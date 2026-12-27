# Offline setup

Install once using the [README](../README.md#install-once-on-windows). Subsequent starts need only local dependencies and browser access to 127.0.0.1.

For an offline first setup, prepare matching Windows wheels and an npm cache on a connected machine with the same Python version and architecture.

~~~powershell
python.exe -m pip download --only-binary=:all: --dest .\wheelhouse -r backend\requirements-dev.txt -r backend\requirements-audio.txt
npm.cmd --prefix frontend ci --no-audit --no-fund --cache .\npm-cache
~~~

Transfer the wheelhouse and cache privately. Install Python packages with --no-index and --find-links against that wheelhouse. Install frontend dependencies with npm ci --offline and --cache against the prepared cache. Keep the caches outside the submission ZIP.

Printed-image OCR requires an installed Windows language. MP3 requires an installed English Windows desktop voice and the optional encoder. All other academic study tools use the model-free CPU path. The public dataset builder is a separate research tool.
