#!/usr/bin/env python3
"""Run continuous live camera monitoring (YOLO + Nemotron).

Run from the repo root (hack-a-claw), not atlas-app/:

  cd /path/to/hack-a-claw
  python3 -m pip install -r requirements.txt
  python3 scripts/live_monitor.py
"""

import asyncio
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if os.getcwd() != ROOT:
    os.chdir(ROOT)
sys.path.insert(0, ROOT)

from backend.env import load_env

load_env()


def _check_numpy_torch() -> None:
    import numpy as np

    major = int(np.__version__.split(".")[0])
    if major >= 2:
        print(
            f"NumPy {np.__version__} is incompatible with this PyTorch build.\n"
            "Fix:  pip install 'numpy>=1.26,<2.0'\n"
            "Then restart the monitor."
        )
        sys.exit(1)


_check_numpy_torch()

from backend.live.monitor_service import LiveMonitorService
from backend.storage import db
from backend.config import CONFIG


async def main():
    db.init_db(CONFIG["storage"]["db_path"])
    # Each cycle downloads ~3 snapshots (~4.5s); interval should exceed that.
    interval = float(os.getenv("LIVE_MONITOR_INTERVAL_SEC", "20"))
    service = LiveMonitorService(poll_interval_sec=interval)
    await service.start()
    print(f"Live monitor running (every {interval}s). Ctrl+C to stop.")
    try:
        while True:
            await asyncio.sleep(60)
    except KeyboardInterrupt:
        await service.stop()
        print("Stopped.")


if __name__ == "__main__":
    asyncio.run(main())
