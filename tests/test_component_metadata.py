#!/usr/bin/env python3
import base64
import hashlib
import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "publish_component_metadata.py"
spec = importlib.util.spec_from_file_location("component_publisher", SCRIPT)
publisher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publisher)

class ComponentMetadataTests(unittest.TestCase):
    def test_manifest_and_catalog_are_signed_and_linked(self):
        with tempfile.TemporaryDirectory() as temporary:
            temp = Path(temporary)
            private_key = temp / "private.pem"
            public_key = temp / "public.pem"
            output = temp / "catalog"
            subprocess.run(["openssl", "genpkey", "-algorithm", "ED25519", "-out", str(private_key)], check=True)
            subprocess.run(["openssl", "pkey", "-in", str(private_key), "-pubout", "-out", str(public_key)], check=True)
            subprocess.run([
                sys.executable, str(SCRIPT),
                "--version", "0.2.0",
                "--version-code", "2",
                "--apk-url", "https://example.invalid/comms-o1.apk",
                "--apk-sha256", "a" * 64,
                "--apk-size", "12345",
                "--certificate-sha256", "b" * 64,
                "--signing-key", str(private_key),
                "--output", str(output)
            ], check=True)

            manifest_path = output / "comms-o1" / "manifest.json"
            catalog_path = output / "catalog.json"
            manifest_bytes = manifest_path.read_bytes()
            manifest = json.loads(manifest_bytes)
            catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
            self.assertEqual(catalog["components"][0]["manifestSha256"], hashlib.sha256(manifest_bytes).hexdigest())
            self.assertEqual(manifest["id"], "dev.rustite.comms-o1")
            self.assertEqual(manifest["android"]["packageName"], "org.comms.o1")
            self.assertEqual(manifest["componentType"], "android_app")
            self.assertTrue(self.verify_document(manifest, public_key, temp, "manifest"))
            self.assertTrue(self.verify_document(catalog, public_key, temp, "catalog"))

    def verify_document(self, document, public_key, temp, label):
        signed = dict(document)
        signature = signed.pop("signature")
        message = temp / (label + ".json")
        signature_file = temp / (label + ".sig")
        message.write_bytes(publisher.canonical(signed))
        signature_file.write_bytes(base64.b64decode(signature["value"]))
        result = subprocess.run([
            "openssl", "pkeyutl", "-verify", "-pubin", "-inkey", str(public_key),
            "-rawin", "-in", str(message), "-sigfile", str(signature_file)
        ], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return result.returncode == 0

if __name__ == "__main__":
    unittest.main()
