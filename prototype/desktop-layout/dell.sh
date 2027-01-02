# Runs on the Dell: build the drawing, screenshot it, print page + shots as one base64 tar.
set -e
rm -rf /tmp/dd && mkdir -p /tmp/dd
node prototype/desktop-layout/build.mjs /tmp/dd > /tmp/dd/build.log 2>&1 || { tail -30 /tmp/dd/build.log; exit 1; }
node prototype/desktop-layout/shot.cjs /tmp/dd
echo B64START
tar -C /tmp/dd -cz page.html $(cd /tmp/dd && ls *.png) | base64 -w0
echo
echo B64END
