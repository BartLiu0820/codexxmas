// Native offline backend for the WebGL scene. GL work takes place on offscreen FBOs only.
#define GL_SILENCE_DEPRECATION
#include <OpenGL/OpenGL.h>
#include <OpenGL/gl3.h>
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iostream>
#include <limits>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

using namespace std;
using Clock = std::chrono::steady_clock;

static void checkGL(const string& what) {
    GLenum error = glGetError();
    if (error != GL_NO_ERROR) {
        ostringstream msg;
        msg << what << " (OpenGL 0x" << hex << error << ")";
        throw runtime_error(msg.str());
    }
}

static void checkCGL(CGLError status, const char *operation) {
    if (status != kCGLNoError)
        throw runtime_error(string(operation) + ": " + CGLErrorString(status));
}

struct Device {
    CGLContextObj context = nullptr;
    Device() {
        const CGLPixelFormatAttribute attributes[] = {
            kCGLPFAOpenGLProfile, (CGLPixelFormatAttribute)0x4100,
            kCGLPFAAccelerated, (CGLPixelFormatAttribute)0
        };
        CGLPixelFormatObj fmt = nullptr;
        GLint n = 0;
        checkCGL(CGLChoosePixelFormat(attributes, &fmt, &n), "CGLChoosePixelFormat");
        if (!n || !fmt) throw runtime_error("No GL 4.1 accelerated pixel format");
        CGLError result = CGLCreateContext(fmt, nullptr, &context);
        CGLDestroyPixelFormat(fmt);
        checkCGL(result, "CGLCreateContext");
        checkCGL(CGLSetCurrentContext(context), "CGLSetCurrentContext");
        cerr << glGetString(GL_RENDERER) << " | GL " << glGetString(GL_VERSION) << '\n';
        glEnable(GL_PROGRAM_POINT_SIZE);
        glEnable(GL_MULTISAMPLE);
        glDisable(GL_DITHER);
        glDisable(GL_FRAMEBUFFER_SRGB);
        glDisable(GL_CULL_FACE);
        glPixelStorei(GL_PACK_ALIGNMENT, 1);
        glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
        checkGL("GL initialization");
    }
    ~Device() {
        CGLSetCurrentContext(nullptr);
        CGLDestroyContext(context);
    }
};

static void checkFramebuffer(const string &name) {
    const GLenum status = glCheckFramebufferStatus(GL_FRAMEBUFFER);
    if (status != GL_FRAMEBUFFER_COMPLETE) {
        ostringstream msg;
        msg << name << " (incomplete framebuffer 0x" << hex << status << ")";
        throw runtime_error(msg.str());
    }
}

struct Target {
    GLuint texture = 0, fbo = 0, draw = 0;
    int width = 0, height = 0;
    GLuint renderbuffer(GLenum slot, GLenum format, int samples) {
        GLuint buffer;
        glGenRenderbuffers(1, &buffer);
        glBindRenderbuffer(GL_RENDERBUFFER, buffer);
        if (samples > 1)
            glRenderbufferStorageMultisample(GL_RENDERBUFFER, samples, format, width, height);
        else
            glRenderbufferStorage(GL_RENDERBUFFER, format, width, height);
        glFramebufferRenderbuffer(GL_FRAMEBUFFER, slot, GL_RENDERBUFFER, buffer);
        return buffer;
    }

    void init(int w, int h, bool hdr, bool depth, int samples = 1) {
        if (w < 1 || h < 1) throw runtime_error("Zero-sized target");
        width = w;
        height = h;
        const GLenum format = hdr ? GL_RGBA16F : GL_RGBA8;
        glGenTextures(1, &texture);
        glBindTexture(GL_TEXTURE_2D, texture);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
        glTexImage2D(GL_TEXTURE_2D, 0, format, w, h, 0, GL_RGBA,
                     hdr ? GL_HALF_FLOAT : GL_UNSIGNED_BYTE, nullptr);
        glBindTexture(GL_TEXTURE_2D, 0);
        glGenFramebuffers(1, &fbo);
        glBindFramebuffer(GL_FRAMEBUFFER, fbo);
        glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, texture, 0);
        checkFramebuffer("texture target");
        if (samples > 1) {
            glGenFramebuffers(1, &draw);
            glBindFramebuffer(GL_FRAMEBUFFER, draw);
            renderbuffer(GL_COLOR_ATTACHMENT0, format, samples);
        } else draw = fbo;
        if (depth) renderbuffer(GL_DEPTH_ATTACHMENT, GL_DEPTH_COMPONENT24, samples);
        checkFramebuffer("draw target");
        checkGL("target initialization");
    }

    void bind() const {
        glBindFramebuffer(GL_FRAMEBUFFER, draw);
        glViewport(0, 0, width, height);
    }

    void resolve() const {
        if (draw == fbo) return;
        glBindFramebuffer(GL_READ_FRAMEBUFFER, draw);
        glBindFramebuffer(GL_DRAW_FRAMEBUFFER, fbo);
        glBlitFramebuffer(0, 0, width, height, 0, 0, width, height, GL_COLOR_BUFFER_BIT, GL_NEAREST);
        glBindFramebuffer(GL_FRAMEBUFFER, fbo);
    }
};

static_assert(sizeof(GLfloat) == 4 && sizeof(GLuint) == 4, "Job data requires 32-bit scalars");

struct Job {
    ifstream in;
    explicit Job(const char *path) : in(path, ios::binary) {
        if (!in) throw runtime_error(string("Cannot open ") + path);
    }
    void bytes(void *dst, size_t count) {
        if (count && !in.read(reinterpret_cast<char *>(dst), count))
            throw runtime_error("Truncated job data");
    }
    GLuint uint32() {
        GLuint n;
        bytes(&n, 4);
        return n;
    }
    string text() {
        GLuint n = uint32();
        if (!n || n > 16777216U) throw runtime_error("Invalid shader length");
        string s(n, '\0');
        bytes(s.data(), n);
        return s;
    }
    // The job packs blobs consecutively without padding. Copy through a
    // temporary vector so the driver never receives an unaligned data pointer.
    GLuint loadBuffer(GLenum target) {
        GLuint n = uint32();
        if (!n) return 0;
        if (n % 4 || n > 2147483648U) throw runtime_error("Invalid VBO/EBO length");
        vector<GLuint> data(n / 4);
        bytes(data.data(), n);
        GLuint buffer = 0;
        glGenBuffers(1, &buffer);
        glBindBuffer(target, buffer);
        glBufferData(target, n, data.data(), GL_STATIC_DRAW);
        checkGL("geometry upload");
        return n;
    }
};

static GLuint shader(GLenum stage, const string &source) {
    GLuint id = glCreateShader(stage);
    const char *src = source.c_str();
    glShaderSource(id, 1, &src, nullptr);
    glCompileShader(id);
    GLint status = GL_FALSE, length = 0;
    glGetShaderiv(id, GL_COMPILE_STATUS, &status);
    glGetShaderiv(id, GL_INFO_LOG_LENGTH, &length);
    if (length > 1) {
        vector<char> log(length);
        glGetShaderInfoLog(id, length, nullptr, log.data());
        cerr << (stage == GL_VERTEX_SHADER ? "Vertex" : "Fragment") << " shader log: " << log.data() << '\n';
    }
    if (!status) {
        istringstream lines(source);
        string line;
        int lineno = 0;
        while (getline(lines, line)) cerr << ++lineno << " | " << line << '\n';
        throw runtime_error("GLSL compilation failed");
    }
    return id;
}

static GLuint program(const string &vertex, const string &fragment) {
    GLuint vs = shader(GL_VERTEX_SHADER, vertex);
    GLuint fs = shader(GL_FRAGMENT_SHADER, fragment);
    GLuint id = glCreateProgram();
    glAttachShader(id, vs);
    glAttachShader(id, fs);
    glLinkProgram(id);
    glDetachShader(id, vs);
    glDetachShader(id, fs);
    glDeleteShader(vs);
    glDeleteShader(fs);
    GLint status = GL_FALSE, length = 0;
    glGetProgramiv(id, GL_LINK_STATUS, &status);
    glGetProgramiv(id, GL_INFO_LOG_LENGTH, &length);
    if (length > 1) {
        vector<char> log(length);
        glGetProgramInfoLog(id, length, nullptr, log.data());
        cerr << "Program link log: " << log.data() << '\n';
    }
    if (!status) throw runtime_error("Program link failed");
    return id;
}

using Frame = array<GLfloat, 64>;
using Targets = array<Target, 8>;

struct Pass {
    GLuint target = 0, blend = 0, depth = 0, vao = 0, prog = 0;
    GLenum mode = GL_TRIANGLES;
    GLsizei count = 0;
    bool indexed = false;
    GLint matrices[4] = {-1, -1, -1, -1};
    bool reads[7] = {};

    void init(Job &job) {
        target = job.uint32();
        blend = job.uint32();
        depth = job.uint32();
        GLuint primitive = job.uint32();
        if (target > 7 || blend > 2 || depth > 2 || primitive > 2)
            throw runtime_error("Invalid pass configuration");
        mode = primitive == 0 ? GL_TRIANGLES : primitive == 1 ? GL_POINTS : GL_LINES;
        string vertex = job.text();
        string fragment = job.text();
        prog = program(vertex, fragment);
        glUseProgram(prog);
        const char *names[] = {"uVP", "uView", "uModel", "uParams"};
        for (int i = 0; i < 4; ++i) matrices[i] = glGetUniformLocation(prog, names[i]);
        for (int i = 0; i < 7; ++i) {
            GLint loc = glGetUniformLocation(prog, ("tex" + to_string(i)).c_str());
            if (loc >= 0) {
                glUniform1i(loc, i);
                reads[i] = true;
            }
        }
        glGenVertexArrays(1, &vao);
        glBindVertexArray(vao);
        GLuint numAttribs = job.uint32();
        if (numAttribs > 16) throw runtime_error("Invalid attribute count");
        GLuint components[16] = {}, stride = 0;
        for (GLuint i = 0; i < numAttribs; ++i) {
            components[i] = job.uint32();
            if (components[i] < 1 || components[i] > 4)
                throw runtime_error("Invalid attribute width");
            stride += 4 * components[i];
        }
        GLuint vbytes = job.loadBuffer(GL_ARRAY_BUFFER);
        GLuint ibytes = job.loadBuffer(GL_ELEMENT_ARRAY_BUFFER);
        if (vbytes) {
            if (!stride || vbytes % stride) throw runtime_error("VBO stride mismatch");
            uintptr_t offset = 0;
            for (GLuint i = 0; i < numAttribs; ++i) {
                glEnableVertexAttribArray(i);
                glVertexAttribPointer(i, components[i], GL_FLOAT, GL_FALSE, stride,
                                      reinterpret_cast<const void *>(offset));
                offset += 4 * components[i];
            }
        }
        indexed = ibytes != 0;
        count = indexed ? ibytes / 4 : vbytes ? vbytes / stride : 3;
        glBindVertexArray(0);
        glBindBuffer(GL_ARRAY_BUFFER, 0);
        glUseProgram(0);
        checkGL("pass initialization");
    }

    void draw(const Frame &frame, const Targets &targets) const {
        glUseProgram(prog);
        glBindVertexArray(vao);
        if (blend) {
            glEnable(GL_BLEND);
            if (blend == 1) glBlendFunc(GL_ONE, GL_ONE);
            else glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
        } else glDisable(GL_BLEND);
        if (depth) {
            glEnable(GL_DEPTH_TEST);
            glDepthFunc(GL_LEQUAL);
        } else glDisable(GL_DEPTH_TEST);
        glDepthMask(depth == 1 ? GL_TRUE : GL_FALSE);
        for (int i = 0; i < 4; ++i)
            if (matrices[i] >= 0)
                glUniformMatrix4fv(matrices[i], 1, GL_FALSE, frame.data() + 16 * i);
        for (GLuint i = 0; i < 7; ++i) {
            // Unbind the current destination even across passes that do not
            // have the matching sampler, so no pass can sample its own FBO.
            if (i == target || reads[i]) {
                glActiveTexture(GL_TEXTURE0 + i);
                glBindTexture(GL_TEXTURE_2D, i == target ? 0 : targets[i].texture);
            }
        }
        if (indexed) glDrawElements(mode, count, GL_UNSIGNED_INT, nullptr);
        else glDrawArrays(mode, 0, count);
    }
};

// A three-deep pixel-pack ring lets the GPU begin the following frames while
// the previous readback is being consumed by the encoder.
struct Stream {
    static constexpr int depth = 3;
    GLuint buffers[depth] = {};
    GLsizeiptr size;
    int w, h, submitted = 0, sent = 0;

    Stream(int width, int height) : size(GLsizeiptr(width) * height * 4), w(width), h(height) {
        glGenBuffers(depth, buffers);
        for (GLuint buffer : buffers) {
            glBindBuffer(GL_PIXEL_PACK_BUFFER, buffer);
            glBufferData(GL_PIXEL_PACK_BUFFER, size, nullptr, GL_STREAM_READ);
        }
        glBindBuffer(GL_PIXEL_PACK_BUFFER, 0);
        checkGL("readback allocation");
    }
    void send() {
        glBindBuffer(GL_PIXEL_PACK_BUFFER, buffers[sent % depth]);
        void *ptr = glMapBufferRange(GL_PIXEL_PACK_BUFFER, 0, size, GL_MAP_READ_BIT);
        if (!ptr) throw runtime_error("Readback mapping failed");
        size_t n = fwrite(ptr, 1, size, stdout);
        if (!glUnmapBuffer(GL_PIXEL_PACK_BUFFER)) throw runtime_error("Readback data corrupted");
        if (n != static_cast<size_t>(size)) throw runtime_error("Writing raw frame to stdout failed");
        glBindBuffer(GL_PIXEL_PACK_BUFFER, 0);
        ++sent;
    }
    void submit(const Target &result) {
        glBindFramebuffer(GL_READ_FRAMEBUFFER, result.fbo);
        glReadBuffer(GL_COLOR_ATTACHMENT0);
        glBindBuffer(GL_PIXEL_PACK_BUFFER, buffers[submitted % depth]);
        glReadPixels(0, 0, w, h, GL_RGBA, GL_UNSIGNED_BYTE, nullptr);
        glBindBuffer(GL_PIXEL_PACK_BUFFER, 0);
        glFlush();
        checkGL("frame readback");
        ++submitted;
        if (submitted - sent == depth) send();
    }
    void finish() {
        while (submitted > sent) send();
        if (fflush(stdout)) throw runtime_error("Flushing stdout failed");
        glDeleteBuffers(depth, buffers);
    }
};

static void run(Job &job) {
    GLuint w = job.uint32(), h = job.uint32(), samples = job.uint32();
    GLuint frames = job.uint32(), npass = job.uint32();
    if (w < 8 || h < 8 || w > 16384 || h > 16384 || !frames || frames > 1000000 ||
        !npass || npass > 4096 || !samples || samples > 64)
        throw runtime_error("Invalid job header");
    cerr << w << "x" << h << ", " << frames << " frames, " << samples << "x sampling, "
         << npass << " passes\n";
    Device device;
    GLint maxSamples = 0;
    glGetIntegerv(GL_MAX_SAMPLES, &maxSamples);
    if (int(samples) > maxSamples)
        throw runtime_error("MSAA requested exceeds GPU limit of " + to_string(maxSamples));
    Targets targets;
    targets[0].init(w, h, true, true, samples);
    for (int t = 1; t < 7; ++t) {
        int scale = 1 << ((t + 1) / 2);
        targets[t].init(w / scale, h / scale, true, false);
    }
    targets[7].init(w, h, false, false);
    vector<Pass> passes(npass);
    bool seenPost = false, seenOutput = false;
    for (GLuint p = 0; p < npass; ++p) {
        try {
            passes[p].init(job);
            if (seenPost && passes[p].target == 0)
                throw runtime_error("Scene pass after first post pass");
            if (passes[p].target) seenPost = true;
            if (passes[p].target == 7) seenOutput = true;
        } catch (const exception &e) {
            throw runtime_error("Pass " + to_string(p) + ": " + e.what());
        }
    }
    if (!seenOutput) throw runtime_error("No pass targets the final output");
    Stream output(w, h);
    auto start = Clock::now();
    for (GLuint f = 0; f < frames; ++f) {
        Frame frame;
        job.bytes(frame.data(), frame.size() * 4);
        targets[0].bind();
        glDepthMask(GL_TRUE);
        glClearColor(0, 0, 0, 0);
        glClearDepth(1.0);
        glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
        GLuint active = 0;
        for (GLuint p = 0; p < npass; ++p) {
            const Pass &pass = passes[p];
            if (pass.target != active) {
                if (active == 0) targets[0].resolve();
                active = pass.target;
                targets[active].bind();
            }
            pass.draw(frame, targets);
            if (!f) checkGL("pass " + to_string(p));
        }
        output.submit(targets[7]);
        if (f + 1 == frames) output.finish();
        if ((f + 1) % 60 == 0 || f + 1 == frames) {
            double sec = chrono::duration<double>(Clock::now() - start).count();
            fprintf(stderr, "%u/%u frames  %.2fs  %.2f fps\n", f + 1, frames, sec, (f + 1) / sec);
        }
    }
}

int main(int argc, char **argv) {
    if (argc != 2) {
        cerr << "Usage: ./render job.bin | ffmpeg -f rawvideo -pixel_format rgba "
                "-video_size WxH -framerate FPS -i - -vf vflip ...\n";
        return 2;
    }
    try {
        Job job(argv[1]);
        run(job);
        return 0;
    } catch (const exception &e) {
        cerr << "Render failed: " << e.what() << '\n';
        return 1;
    }
}
