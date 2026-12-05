"""Smoke-test an offline package using the native deployment entry points."""
import argparse
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
from urllib.error import URLError
from urllib.request import urlopen


def copy_environment(directory):
    env = {**os.environ, 'PATH': str(directory), 'FORCE': '1'}
    if os.name != 'nt':
        directory.mkdir()
        for command in ('dirname', 'find', 'sort', 'diff', 'shasum', 'sha256sum', 'ls', 'mkdir', 'cp'):
            source = shutil.which(command)
            if source:
                (directory / command).symlink_to(source)
    return env


def free_port():
    with socket.socket() as probe:
        probe.bind(('127.0.0.1', 0))
        return probe.getsockname()[1]


def check_homepage(port, expected):
    for _ in range(50):
        try:
            with urlopen(f'http://127.0.0.1:{port}/', timeout=1) as response:
                if response.read() != expected:
                    raise RuntimeError('The server returned an unexpected home page')
                return
        except (URLError, TimeoutError):
            time.sleep(0.2)
    raise RuntimeError('The package server did not respond')


def main(archive):
    subprocess.run([sys.executable, str(Path(__file__).with_name('package-archive.py')), str(archive)], check=True)
    with TemporaryDirectory() as directory:
        root = Path(directory)
        package = root / 'extracted'
        shutil.unpack_archive(archive, package)
        target = root / 'copied site'
        expected = (package / 'site/index.html').read_bytes()
        copy_env = copy_environment(root / 'tools')
        port = free_port()
        if os.name == 'nt':
            powershell = shutil.which('powershell') or shutil.which('pwsh')
            command = [powershell, '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', str(package / 'Deploy.ps1')]
            subprocess.run([*command, '-Mode', 'copy', '-Target', str(target), '-Force'], env=copy_env, check=True)
            launch = subprocess.run([*command, '-Mode', 'serve', '-Port', str(port), '-Force'],
                                    capture_output=True, text=True, errors='replace', timeout=30)
            if launch.returncode:
                raise RuntimeError(f'Package start failed:\n{launch.stdout}\n{launch.stderr}')
            pid = re.search(r'\(PID (\d+)\)', launch.stdout)
            if not pid:
                raise RuntimeError(f'No serving process reported: {launch.stdout}')
            try:
                check_homepage(port, expected)
            finally:
                subprocess.run([powershell, '-NoProfile', '-Command', f'Stop-Process -Id {int(pid[1])}'], check=True)
        else:
            command = [shutil.which('bash'), str(package / 'deploy.sh')]
            subprocess.run([*command, 'copy', str(target)], env=copy_env, check=True)
            process = subprocess.Popen([*command, 'serve', str(port)], env={**os.environ, 'FORCE': '1'})
            try:
                check_homepage(port, expected)
            finally:
                process.terminate()
                process.wait(timeout=10)
        if (target / 'index.html').read_bytes() != expected:
            raise RuntimeError('Copy mode did not write the packaged home page')
        print('PASS: package extraction, copy without Python on PATH, and loopback homepage')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    main(parser.parse_args().archive)
