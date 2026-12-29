@echo off
title AJIET Pulse
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo Python is not installed.
  echo Install it from https://www.python.org/downloads/ and TICK "Add python.exe to PATH".
  echo Then double-click this file again.
  echo.
  pause
  exit /b
)

if not exist "data\ajiet.db" (
  echo Creating demo data, please wait...
  python server\seed.py
)

echo.
echo    AJIET PULSE is starting
echo    ---------------------------------------------
echo    Parent app   :  http://localhost:8000/
echo    Staff panel  :  http://localhost:8000/admin
echo.
echo    Login as parent  :  9845012345   (OTP appears on screen)
echo    Login as faculty :  AJ-FAC-124   password ajiet@123
echo    Login as principal: AJ-FAC-101  password ajiet@123
echo    ---------------------------------------------
echo    Keep this black window open. Press Ctrl+C to stop.
echo.

python server\app.py
pause
