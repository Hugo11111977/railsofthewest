/*
 * DioramaRenderer
 * ---------------------------------------------------------------------------
 * Kapselt Renderer, Szene, orthografische Diorama-Kamera, Licht/Schatten und
 * die 90°-Drehlogik. Die Spiellogik (Kacheln, Wirtschaft, Gleise, Züge)
 * bleibt vollständig in index.html und greift nur über diese Schnittstelle
 * auf die 3D-Ausgabe zu.
 */
(function (global) {
    'use strict';

    class DioramaRenderer {
        constructor(options = {}) {
            const {
                sidebarWidth = 294,
                pitchDegrees = 45,
                camDistance = 1450,
                frustumSize = 620
            } = options;

            this.sidebarWidth = sidebarWidth;
            this.pitch = THREE.MathUtils.degToRad(pitchDegrees); // Diorama-Draufsicht (45°–55°)
            this.camDistance = camDistance;
            this.frustumSize = frustumSize;
            this.yaw = 0;
            this.width = window.innerWidth;
            this.height = window.innerHeight;

            // -----------------------------------------------------------------
            // Szene & Renderer
            // -----------------------------------------------------------------
            this.scene = new THREE.Scene();
            this.scene.background = new THREE.Color(0x1b1815); // warmes, dunkles Tisch-Braun

            this.renderer = new THREE.WebGLRenderer({
                antialias: true,
                powerPreference: 'high-performance'
            });
            this.renderer.domElement.id = 'game-canvas';
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            this.renderer.setSize(this.width, this.height);
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.renderer.outputEncoding = THREE.LinearEncoding;
            this.renderer.toneMapping = THREE.NoToneMapping;
            document.body.appendChild(this.renderer.domElement);

            this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 50, 4500);

            // -----------------------------------------------------------------
            // Vintage-Diorama-Beleuchtung
            // Warme Sonne aus Nordwesten + weiches Himmels-/Bodenlicht.
            // -----------------------------------------------------------------
            this.hemiLight = new THREE.HemisphereLight(0xfff1d8, 0x7d6b56, 0.64);
            this.scene.add(this.hemiLight);

            this.sunLight = new THREE.DirectionalLight(0xffe7c4, 0.86);
            this.sunLight.castShadow = true;
            this.sunLight.shadow.mapSize.width = 2048;
            this.sunLight.shadow.mapSize.height = 2048;
            const shadowCam = this.sunLight.shadow.camera;
            shadowCam.left = -720;
            shadowCam.right = 720;
            shadowCam.top = 720;
            shadowCam.bottom = -720;
            shadowCam.near = 100;
            shadowCam.far = 3800;
            this.sunLight.shadow.bias = -0.0005;
            if ('normalBias' in this.sunLight.shadow) {
                this.sunLight.shadow.normalBias = 0.85;
            }
            this.scene.add(this.sunLight);
            this.scene.add(this.sunLight.target);

            // Dezentes kühles Gegenlicht von Südosten, damit Schattenhänge nicht zulaufen
            this.fillLight = new THREE.DirectionalLight(0xa9c0cf, 0.12);
            this.scene.add(this.fillLight);
            this.scene.add(this.fillLight.target);

            // Weltkoordinaten: +x = Osten, -z = Norden, -x = Westen
            this.sunOffset = new THREE.Vector3(-760, 1120, -760); // NW, ca. 46° Einfallswinkel (angenehmes Tageslicht)
            this.fillOffset = new THREE.Vector3(620, 520, 700);

            this.updateProjection();
        }

        // Passt Kamera und Canvas an Fenstergröße an.
        resize(width, height) {
            if (width && height) {
                this.width = width;
                this.height = height;
            }
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            this.renderer.setSize(this.width, this.height);
            this.updateProjection();
        }

        setFrustum(size) {
            this.frustumSize = size;
            this.updateProjection();
        }

        updateProjection() {
            const w = this.width;
            const h = this.height;
            const aspect = w / h;
            const f = this.frustumSize;
            const cam = this.camera;
            cam.left = (-f * aspect) / 2;
            cam.right = (f * aspect) / 2;
            cam.top = f / 2;
            cam.bottom = -f / 2;
            // Spielfeld links neben der festen Seitenleiste zentrieren
            cam.setViewOffset(w, h, this.sidebarWidth / 2, 0, w, h);
            cam.updateProjectionMatrix();

            // Schattenkegel an Zoomstufe anpassen (scharf im Nahbereich, großzügig in der Übersicht)
            const shadowExtent = Math.max(640, Math.min(1350, f * 1.15 + 180));
            const sc = this.sunLight.shadow.camera;
            if (sc.right !== shadowExtent) {
                sc.left = -shadowExtent;
                sc.right = shadowExtent;
                sc.top = shadowExtent;
                sc.bottom = -shadowExtent;
                sc.updateProjectionMatrix();
            }
        }

        updateCameraTransform(target, yaw) {
            this.yaw = yaw;
            const cam = this.camera;
            const horizDist = Math.cos(this.pitch) * this.camDistance;
            const vertDist = Math.sin(this.pitch) * this.camDistance;

            cam.position.set(
                target.x + Math.sin(yaw) * horizDist,
                target.y + vertDist,
                target.z + Math.cos(yaw) * horizDist
            );
            cam.lookAt(target);

            // Sonne bleibt in Weltkoordinaten im Nordwesten; Schattenkegel folgt der Kamera
            const sun = this.sunLight;
            sun.position.set(
                target.x + this.sunOffset.x,
                target.y + this.sunOffset.y,
                target.z + this.sunOffset.z
            );
            sun.target.position.set(target.x, target.y, target.z);
            sun.target.updateMatrixWorld();

            const fill = this.fillLight;
            fill.position.set(
                target.x + this.fillOffset.x,
                target.y + this.fillOffset.y,
                target.z + this.fillOffset.z
            );
            fill.target.position.set(target.x, target.y, target.z);
            fill.target.updateMatrixWorld();
        }

        render() {
            this.renderer.render(this.scene, this.camera);
        }
    }

    global.DioramaRenderer = DioramaRenderer;
})(window);
