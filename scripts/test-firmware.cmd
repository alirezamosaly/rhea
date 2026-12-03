@echo off
call "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat" >nul
if errorlevel 1 exit /b 1
cl /nologo /std:c++17 /EHsc /W4 /I firmware/include /I tests/firmware tests/firmware/core.cpp firmware/src/processing.cpp firmware/src/led_effects.cpp firmware/src/storage-integrity.cpp firmware/src/storage.cpp /Fe:tests\.build\core.exe /Fo:tests\.build\
if errorlevel 1 exit /b 1
cl /nologo /std:c++17 /EHsc /W4 /I firmware/include /I tests/firmware tests/firmware/integration.cpp firmware/src/runtime.cpp firmware/src/processing.cpp firmware/src/led_effects.cpp firmware/src/storage-integrity.cpp firmware/src/storage.cpp /Fe:tests\.build\runtime.exe /Fo:tests\.build\
exit /b %errorlevel%
