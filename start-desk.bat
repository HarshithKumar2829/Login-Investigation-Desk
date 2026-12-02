@echo off
start "" "http://127.0.0.1:8484/"
powershell -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Port 8484
