#!/usr/bin/env python3
import argparse
import shutil
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"


def copy_tree(source: Path, destination: Path) -> None:
    if not source.exists():
        raise SystemExit(f"Unknown template: {source}")
    destination.mkdir(parents=True, exist_ok=True)
    for item in source.rglob("*"):
        rel = item.relative_to(source)
        target = destination / rel
        if item.is_dir():
            target.mkdir(parents=True, exist_ok=True)
        else:
            if target.exists():
                raise SystemExit(f"Refusing to overwrite existing file: {target}")
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(item, target)


def main() -> None:
    parser = argparse.ArgumentParser(description="Copy reusable-comments templates into a project.")
    parser.add_argument("template", choices=["react-antd", "spring-boot", "all"])
    parser.add_argument("destination", help="Destination directory inside the target project")
    args = parser.parse_args()

    destination = Path(args.destination).expanduser().resolve()
    templates = ["react-antd", "spring-boot"] if args.template == "all" else [args.template]
    for template in templates:
        copy_tree(ASSETS / template, destination / template if args.template == "all" else destination)
    print(f"Copied {', '.join(templates)} template(s) to {destination}")


if __name__ == "__main__":
    main()
