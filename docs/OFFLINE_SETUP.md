# Offline setup

Follow the [installation guide](INSTALLATION_GUIDE.md) once with dependency access. Keep the Python environment and npm installation on the machine that will run the project. Disconnect Internet access and repeat startup and the sample demo. The local app needs loopback connections between Chrome, Vite and FastAPI.

For a disconnected first install, prepare matching Windows wheels and an npm cache on a connected setup machine. Use the same Python major and minor version and CPU architecture as the target.

~~~powershell
python.exe -m pip download --only-binary=:all: --dest .\wheelhouse -r backend\requirements-dev.txt -r backend\requirements-audio.txt
npm.cmd --prefix frontend ci --no-audit --no-fund --cache .\npm-cache
~~~

Transfer the wheelhouse and npm cache privately to the offline target. Create the virtual environment there and install using --no-index --find-links with the local wheelhouse. Use npm ci --offline --no-audit --no-fund with the copied cache and the included lockfile. The submission ZIP contains source and dependency specifications. Keep these machine-specific dependency caches separate.

English Audio Studio uses installed Windows desktop voices and the optional FFmpeg wheel. Two voices are needed for a podcast. Printed-image OCR needs an installed Windows OCR language. The default summarizer and retrieval engine need zero model weights, GPU drivers or paid services. The dataset builder is a research utility for deliberate connected use. Demonstration and evaluation use the included frozen data.
