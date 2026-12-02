@echo off
chcp 65001 >nul
title LA English
cd /d "%~dp0"

rem Tim Python that (lenh "python" tren Windows co the chi la loi tat mo Microsoft Store)
set "PY="
python -c "import sys" >nul 2>&1 && set "PY=python"
if not defined PY py -3 -c "import sys" >nul 2>&1 && set "PY=py -3"

if not defined PY (
  echo Khong tim thay Python - mo ung dung truc tiep tu file.
  echo ^(Mot so tinh nang nhu cham diem phat am co the khong hoat dong. Nen cai Python tu python.org^)
  start "" "%~dp0index.html"
  timeout /t 6 >nul
  exit /b 0
)

%PY% server.py 8765
if errorlevel 2 pause
