@echo off
chcp 65001 >nul
cd /d "%~dp0tools"
echo [1/3] Chuyen video FLV sang MP4...
python convert.py || goto :err
echo [2/3] Tao phu de bang Whisper (co the mat 1-2 gio, chay lai duoc)...
python transcribe.py small.en || goto :err
echo [3/3] Dong goi du lieu...
python build_data.py || goto :err
echo Xong! Mo file "Mo ung dung.bat" de hoc.
pause
exit /b 0
:err
echo Co loi xay ra. Can cai: python -m pip install imageio-ffmpeg faster-whisper
pause
