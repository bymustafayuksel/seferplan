@echo off
cd /d "%~dp0"
echo Servisim Android GPS test paketi hazirlaniyor.
echo Expo hesabinizla bu pencerede oturum acmaniz istenecek.
echo.
call npx --yes eas-cli@latest login
if errorlevel 1 goto fail
node prepare-eas-env.cjs
if errorlevel 1 goto fail
call npx --yes eas-cli@latest build:configure
if errorlevel 1 goto fail
node prepare-eas-env.cjs
if errorlevel 1 goto fail
call npx --yes eas-cli@latest build --profile preview --platform android
if errorlevel 1 goto fail
echo.
echo Derleme tamamlandi. Expo'nun verdigi kurulum baglantisini Android telefonda acin.
pause
exit /b 0
:fail
echo.
echo Islem tamamlanamadi. Yukaridaki hata mesajini kontrol edin.
pause
exit /b 1
