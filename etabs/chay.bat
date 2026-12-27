@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul && (set PY=py -3) || (set PY=python)
%PY% --version >nul 2>nul || (echo Chua co Python. Cai tu https://www.python.org/downloads/ va chon "Add python.exe to PATH". & pause & exit /b 1)
if "%~1"=="--thu" goto chay
%PY% -c "import comtypes" >nul 2>nul || %PY% -m pip install --user comtypes || (echo Khong cai duoc comtypes. Kiem tra mang. & pause & exit /b 1)
:chay
%PY% chay.py %*
if errorlevel 1 pause
