#!/usr/bin/python3 -I
"""在 Mac 上双击预览《蓉城星雪》。只向同一网络提供打包好的 index.html。"""
import ipaddress
import re
import secrets
import subprocess
import sys
import tempfile
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


def lan_ip():
    # 只选实体网络接口的私有地址，排除 VPN、虚拟网桥及公网地址。
    nets = [ipaddress.ip_network(n) for n in ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16')]
    info = subprocess.check_output(['/sbin/ifconfig', '-a'], text=True)
    for block in re.split(r'\n(?=\S)', info):
        if re.match(r'en\d+:', block) and 'status: active' in block:
            for addr in re.findall(r'\binet ([\d.]+) ', block):
                if any(ipaddress.ip_address(addr) in net for net in nets):
                    return addr
    sys.exit('没有找到可用的私有 IPv4 地址。请连接家中 Wi-Fi 后重新打开。')


def qr(url):
    # 用系统 Core Image 离线生成黑白像素。每个终端字符显示上下两个像素。
    code = r"""
#import <CoreImage/CoreImage.h>
int main(int argc, char **argv) {
    CIFilter *f = [CIFilter filterWithName:@"CIQRCodeGenerator"];
    [f setValue:[NSData dataWithBytes:argv[1] length:strlen(argv[1])] forKey:@"inputMessage"];
    CIImage *im = f.outputImage;
    CIContext *ctx = [CIContext contextWithOptions:@{kCIContextUseSoftwareRenderer: @YES}];
    if (!ctx || !im) return 1;
    int n = (int)im.extent.size.width;
    uint8_t pixels[n*n*4];
    memset(pixels, 0, sizeof(pixels));
    [ctx render:im toBitmap:pixels rowBytes:n*4 bounds:im.extent
        format:kCIFormatRGBA8 colorSpace:CGColorSpaceCreateDeviceRGB()];
    for (int i = 0; i < n*n; i++) {
        putchar(pixels[i*4] < 128 ? '1' : '0');
        if ((i+1)%n == 0) putchar('\n');
    }
}
"""
    try:
        with tempfile.TemporaryDirectory() as folder:
            binary = folder + '/qr'
            subprocess.run(['/usr/bin/clang', '-x', 'objective-c', '-fno-modules',
                            '-framework', 'CoreImage', '-framework', 'CoreGraphics',
                            '-framework', 'Foundation', '-o', binary, '-'], input=code,
                           capture_output=True, text=True, timeout=8, check=True)
            rows = subprocess.check_output([binary, url], text=True, timeout=5,
                                           stderr=subprocess.DEVNULL).splitlines()
    except (OSError, subprocess.SubprocessError):
        return
    while rows and not rows[0].strip('0'):
        rows = [row[1:-1] for row in rows[1:-1]]
    n = len(rows)
    if n < 21 or not rows[0].startswith('11111110') or not rows[0].endswith('01111111'):
        return
    blank = '0' * (n + 8)
    rows = [blank] * 4 + ['0000' + r + '0000' for r in rows] + [blank] * 5
    for a, b in zip(rows[::2], rows[1::2]):
        line = ''.join(' ▄▀█'[int(x + y, 2)] for x, y in zip(a, b))
        print('\033[30;107m' + line + '\033[0m')
    return True


def main():
    if sys.argv[1:] not in ([], ['--test']):
        sys.exit('请双击启动，或使用 --test 进行本机测试。')
    test = sys.argv[1:] == ['--test']
    page = Path(__file__).resolve().with_name('index.html')
    if page.is_symlink() or not page.is_file():
        sys.exit('未找到 index.html，请将预览脚本和网页放在同一目录。')
    host = '127.0.0.1' if test else lan_ip()
    html = page.read_bytes()
    route = '/' + secrets.token_urlsafe(16)

    class Preview(BaseHTTPRequestHandler):
        timeout = 10

        def log_message(self, *args):
            pass

        def do_GET(self):
            if self.path != route:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(html)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Referrer-Policy', 'no-referrer')
            self.end_headers()
            if self.command == 'GET':
                self.wfile.write(html)

        do_HEAD = do_GET

    with ThreadingHTTPServer((host, 0), Preview) as server:
        server.timeout = 1
        deadline = time.monotonic() + 1800
        url = f'http://{host}:{server.server_port}{route}'
        print('《蓉城星雪》  ' + ('仅限本机测试' if test else '手机和 Mac 请连接同一个 Wi-Fi'))
        print('预览地址', url, flush=True)
        if not qr(url):
            print('二维码暂不可用，请在浏览器中输入上方地址。')
        print('请保留终端窗口，30 分钟后自动关闭，按 Control + C 可提前结束。', flush=True)
        while time.monotonic() < deadline:
            server.handle_request()


try:
    main()
except KeyboardInterrupt:
    pass
except OSError as e:
    sys.exit(f'预览启动失败，请检查文件和网络连接后重试。错误码 {e.errno}')
print('\n预览已关闭。')
