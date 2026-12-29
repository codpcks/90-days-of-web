set -e
VERSION=$(node -p "require('./package.json').version")
V=45.8.2; rm -rf out; mkdir -p "out/win/90 Days of Web" out/linux
unzip -q dl/electron-v$V-win32-x64.zip -d "out/win/90 Days of Web" & unzip -q dl/electron-v$V-linux-x64.zip -d out/linux & wait
for R in "out/win/90 Days of Web" out/linux; do
  rm -f "$R/resources/default_app.asar"; mkdir -p "$R/resources/app"
  cp electron/main.cjs electron/updater.cjs electron/preload.cjs dist/index.html assets/icon.png "$R/resources/app/"
  echo '{"name":"ninety-days-of-web","productName":"90 Days of Web","version":"'"$VERSION"'","main":"main.cjs"}' > "$R/resources/app/package.json"
  find "$R/locales" -name '*.pak' ! -name 'en-US.pak' ! -name 'ko.pak' -delete
done
node scripts/exe.mjs "out/win/90 Days of Web/electron.exe" "out/win/90 Days of Web/90 Days of Web.exe"
rm "out/win/90 Days of Web/electron.exe"
