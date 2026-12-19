@echo off
title SeferPlan Web Sunucusu
cd /d "%~dp0"
if not exist node_modules (
  call npm.cmd ci
  if errorlevel 1 exit /b 1
)
if not exist .env.local copy .env.example .env.local >nul
echo SeferPlan baslatiliyor...
echo Bilgisayarda: http://127.0.0.1:3000
echo Telefonda: http://BILGISAYAR_IP_ADRESI:3000 ^(ayni agda^)
echo Kapatmak icin bu pencerede Ctrl+C kullanin.
call npm.cmd run dev
