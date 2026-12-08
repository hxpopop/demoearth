@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo   DemoEarth 30s 片头 - 本地预览
echo   ------------------------------------------------------------
echo   浏览器需要 http 才能播放音频与导出 MP4（file:// 会被拦）。
echo   服务地址: http://127.0.0.1:8848/promo.html
echo   关闭本窗口即停止服务。
echo.
start "" cmd /c "timeout /t 2 >nul & start http://127.0.0.1:8848/promo.html"
python tools/serve.py 8848
if errorlevel 1 (
  echo.
  echo   [错误] 没能启动 Python。请确认已安装 Python 3，或手动执行:
  echo          python tools/serve.py 8848
  pause
)
