@echo off
title SeferPlan Mobil Onizleme
if not "%~dp0"=="" (
  cd /d "%~dp0"
) else (
  cd /d "C:\Users\Musty\Documents\Codex\2026-10-23\referenced-chatgpt-conversation-this-is-an\outputs\servis-sofor-mobil"
)
echo SeferPlan mobil ekran onizlemesi baslatiliyor...
echo Telefon ve bilgisayar ayni Wi-Fi aginda olmali.
echo Android'de Expo Go uygulamasiyla QR kodu okutun.
echo Ornek ekranlar gercek islem yapmaz. Gercek hesapla giris yaparsan ekran acikken GPS testi yapabilirsin.
echo Ekran kilidi ve arka plan GPS testi icin APK gerekir.
echo.
if exist ".\node_modules\.bin\expo.cmd" (
  call ".\node_modules\.bin\expo.cmd" start --go --lan --clear
) else (
  call npx.cmd --yes expo start --go --lan --clear
)
pause
