#!/usr/bin/env python3
"""Create the Rustite v1 COMMS-O1 manifest and signed catalog.

Signatures use Ed25519 over compact, sorted-key UTF-8 JSON with the signature
property omitted. The schema uses only integer JSON numbers, avoiding
floating-point canonicalization ambiguity.
"""
import argparse
import base64
import hashlib
import json
import os
import subprocess
import tempfile
from pathlib import Path

KEY_ID = "rustite-component-2026-01"
COMPONENT_ID = "dev.rustite.comms-o1"
MANIFEST_URL = "https://raw.githubusercontent.com/mohammedlway3-coder/COMMS-O1/main/catalog/comms-o1/manifest.json"
CATALOG_URL = "https://raw.githubusercontent.com/mohammedlway3-coder/COMMS-O1/main/catalog/catalog.json"

def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode("utf-8")

def sign(data, key_path):
    # OpenSSL's Ed25519 one-shot operation needs a seekable input file.
    with tempfile.TemporaryDirectory() as temporary:
        source = Path(temporary) / "message.bin"
        signature = Path(temporary) / "signature.bin"
        source.write_bytes(data)
        subprocess.run(
            ["openssl", "pkeyutl", "-sign", "-rawin", "-inkey", str(key_path),
             "-in", str(source), "-out", str(signature)],
            check=True
        )
        return base64.b64encode(signature.read_bytes()).decode("ascii")

def write_signed(document, key_path, destination):
    signature = sign(canonical(document), key_path)
    signed = dict(document)
    signed["signature"] = {"algorithm": "Ed25519", "keyId": KEY_ID, "value": signature}
    raw = (json.dumps(signed, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(raw)
    return hashlib.sha256(raw).hexdigest()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--version", required=True)
    parser.add_argument("--version-code", required=True, type=int)
    parser.add_argument("--apk-url", required=True)
    parser.add_argument("--apk-sha256", required=True)
    parser.add_argument("--apk-size", required=True, type=int)
    parser.add_argument("--certificate-sha256", required=True)
    parser.add_argument("--signing-key", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    key = Path(args.signing_key)
    if not key.is_file():
        raise SystemExit("Ed25519 component signing key is missing")
    for label, digest in (("APK", args.apk_sha256), ("certificate", args.certificate_sha256)):
        if len(digest) != 64 or any(c not in "0123456789abcdefABCDEF" for c in digest):
            raise SystemExit(f"Invalid {label} SHA-256")

    manifest = {
        "schemaVersion": 1,
        "id": COMPONENT_ID,
        "name": "COMMS-O1",
        "version": args.version,
        "componentType": "android_app",
        "description": "Experimental messaging companion using a WebView and WebRTC prototype. Network reliability and features remain under active development.",
        "publisher": {"id": "mohammedlway3-coder", "displayName": "Rustite"},
        "compatibility": {"minRustiteVersionCode": 536, "maxRustiteVersionCode": None, "minAndroidApi": 26},
        "permissions": ["network"],
        "capabilities": ["messaging.experimental", "webrtc.experimental"],
        "artifacts": {"full": {"url": args.apk_url, "sizeBytes": args.apk_size, "sha256": args.apk_sha256.lower()}},
        "android": {
            "packageName": "org.comms.o1",
            "versionCode": args.version_code,
            "signingCertificateSha256": args.certificate_sha256.lower()
        }
    }
    out = Path(args.output)
    manifest_path = out / "comms-o1" / "manifest.json"
    manifest_hash = write_signed(manifest, key, manifest_path)
    catalog = {
        "schemaVersion": 1,
        "components": [{
            "id": COMPONENT_ID,
            "name": "COMMS-O1",
            "version": args.version,
            "manifestUrl": MANIFEST_URL,
            "manifestSha256": manifest_hash
        }]
    }
    write_signed(catalog, key, out / "catalog.json")
    print(f"Created signed manifest and catalog for {COMPONENT_ID} {args.version}")

if __name__ == "__main__":
    main()
