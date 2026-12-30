# python -I decode.py <log> <out dir>: writes page.html and the pictures printed in the build log.
import base64, gzip, os, re, sys
log = open(sys.argv[1], encoding='utf-8', errors='replace').read()
os.makedirs(sys.argv[2], exist_ok=True)
page = re.search(r'B64BEGIN\s+(\S+)\s+B64END', log)
if page:
    open(os.path.join(sys.argv[2], 'page.html'), 'wb').write(gzip.decompress(base64.b64decode(page.group(1))))
shots = re.findall(r'^SHOT (\S+) (\S+)\s*$', log, re.M)
for name, data in shots:
    open(os.path.join(sys.argv[2], name + '.jpg'), 'wb').write(base64.b64decode(data))
print(len(shots), 'pictures')
