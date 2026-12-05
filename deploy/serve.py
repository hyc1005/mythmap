"""Serve a verified MythMap package on loopback."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.request import urlopen
import webbrowser


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('port', type=int)
    parser.add_argument('--open', action='store_true')
    args = parser.parse_args()
    directory = Path(__file__).resolve().parent / 'site'
    handler = partial(SimpleHTTPRequestHandler, directory=directory)
    url = f'http://127.0.0.1:{args.port}/'
    with ThreadingHTTPServer(('127.0.0.1', args.port), handler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with urlopen(url, timeout=5) as response:
                if response.read() != (directory / 'index.html').read_bytes():
                    raise RuntimeError('Local server did not return the packaged home page')
            print(f'Serving {url} (Ctrl+C to stop)', flush=True)
            if args.open:
                webbrowser.open(url)
            while worker.is_alive():
                worker.join(timeout=1)
        except KeyboardInterrupt:
            pass
        finally:
            server.shutdown()


if __name__ == '__main__':
    main()
