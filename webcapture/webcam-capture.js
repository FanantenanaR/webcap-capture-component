class WebcamCapture extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.stream = null;
    this.capturedBlob = null;
  }

  connectedCallback() {
    this.targetInputId = this.getAttribute('target-input');
    this.render();
    this.bindEvents();
  }

  disconnectedCallback() {
    this.stopStream();
  }

  render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host { 
          all: initial; 
          font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; 
          display: inline-block;
        }

        /* Button Styles */
        .btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0.5rem 0.75rem;
          border-radius: 0.25rem;
          font-size: 0.875rem;
          font-weight: 500;
          cursor: pointer;
          border: none;
          transition: background-color 0.2s;
        }

        .btn-primary {
          background-color: #2563eb;
          color: white;
        }
        .btn-primary:hover { background-color: #1d4ed8; }

        .btn-success {
          background-color: #16a34a;
          color: white;
        }
        .btn-success:hover { background-color: #15803d; }

        .btn-warning {
          background-color: #eab308;
          color: white;
        }
        .btn-warning:hover { background-color: #ca8a04; }

        .btn-secondary {
          background-color: #9ca3af;
          color: white;
        }
        .btn-secondary:hover { background-color: #6b7280; }

        /* Modal Overlay */
        .overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.6);
          display: none;
          justify-content: center;
          align-items: center;
          z-index: 9999;
          opacity: 0;
          transition: opacity 0.2s ease-in-out;
        }

        .overlay.open {
          display: flex;
          opacity: 1;
        }

        /* Modal Content */
        .modal {
          background: white;
          border-radius: 0.5rem;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
          width: 100%;
          max-width: 36rem; /* max-w-xl */
          padding: 1rem;
          margin: 1rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .modal-header {
          font-size: 1.125rem;
          font-weight: 600;
          color: #111827;
        }

        .form-group {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
        }

        .form-label {
          font-size: 0.875rem;
          font-weight: 500;
          color: #374151;
        }

        select {
          display: block;
          width: 100%;
          border-radius: 0.25rem;
          border: 1px solid #d1d5db;
          padding: 0.5rem;
          font-size: 0.875rem;
        }
        select:focus {
          outline: 2px solid #2563eb;
          border-color: #2563eb;
        }

        /* Video Area */
        .video-container {
          position: relative;
          background-color: black;
          border-radius: 0.25rem;
          overflow: hidden;
          aspect-ratio: 16 / 9;
          width: 100%;
        }

        video, canvas {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: contain;
        }

        .hidden {
          display: none !important;
        }

        /* Footer Actions */
        .modal-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 0.5rem;
        }

        .btn-group {
          display: flex;
          gap: 0.5rem;
        }
      </style>

      <!-- Trigger Button -->
      <button id="openBtn" class="btn btn-primary" type="button" title="Prendre une photo">
        📷
      </button>

      <!-- Modal -->
      <div class="overlay" id="overlay">
        <div class="modal">
          <h2 class="modal-header">Prendre une photo</h2>

          <!-- Camera Select -->
          <div class="form-group">
            <label class="form-label">Source caméra</label>
            <select id="cameraSelect"></select>
          </div>

          <!-- Viewport -->
          <div class="video-container">
            <video id="video" autoplay playsinline></video>
            <canvas id="canvas" class="hidden"></canvas>
          </div>

          <!-- Actions -->
          <div class="modal-footer">
            <div class="btn-group">
              <button id="captureBtn" class="btn btn-success">Prendre</button>
              <button id="retakeBtn" class="btn btn-warning hidden">Reprendre</button>
            </div>

            <div class="btn-group">
              <button id="confirmBtn" class="btn btn-primary hidden">Garder</button>
              <button id="closeBtn" class="btn btn-secondary">Fermer</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  bindEvents() {
    this.els = {
      openBtn: this.shadowRoot.getElementById('openBtn'),
      overlay: this.shadowRoot.getElementById('overlay'),
      cameraSelect: this.shadowRoot.getElementById('cameraSelect'),
      video: this.shadowRoot.getElementById('video'),
      canvas: this.shadowRoot.getElementById('canvas'),
      captureBtn: this.shadowRoot.getElementById('captureBtn'),
      retakeBtn: this.shadowRoot.getElementById('retakeBtn'),
      confirmBtn: this.shadowRoot.getElementById('confirmBtn'),
      closeBtn: this.shadowRoot.getElementById('closeBtn'),
    };

    this.els.openBtn.addEventListener('click', () => this.open());
    this.els.closeBtn.addEventListener('click', () => this.close());
    this.els.cameraSelect.addEventListener('change', () => this.startCamera(this.els.cameraSelect.value));
    this.els.captureBtn.addEventListener('click', () => this.capture());
    this.els.retakeBtn.addEventListener('click', () => this.retake());
    this.els.confirmBtn.addEventListener('click', () => this.confirm());
    
    // Close on click outside modal
    this.els.overlay.addEventListener('click', (e) => {
      if (e.target === this.els.overlay) this.close();
    });
  }

  async open() {
    this.els.overlay.classList.add('open');
    await this.loadCameras();
  }

  close() {
    this.stopStream();
    this.resetCapture();
    this.els.overlay.classList.remove('open');
  }

  async loadCameras() {
    try {
      // Request permission first
      await navigator.mediaDevices.getUserMedia({ video: true });

      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(d => d.kind === 'videoinput');

      this.els.cameraSelect.innerHTML = '';
      videoDevices.forEach((device, index) => {
        const option = document.createElement('option');
        option.value = device.deviceId;
        option.text = device.label || `Caméra ${index + 1}`;
        this.els.cameraSelect.appendChild(option);
      });

      if (videoDevices.length > 0) {
        this.startCamera(videoDevices[0].deviceId);
      }
    } catch (err) {
      console.error('Error accessing camera:', err);
      alert('Impossible d\'accéder à la caméra. Vérifiez les permissions.');
    }
  }

  async startCamera(deviceId) {
    this.stopStream();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: deviceId } }
      });
      this.els.video.srcObject = this.stream;
    } catch (err) {
      console.error('Error starting camera:', err);
    }
  }

  stopStream() {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
  }

  capture() {
    const { video, canvas } = this.els;
    const ctx = canvas.getContext('2d');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    canvas.toBlob(blob => {
      this.capturedBlob = blob;
    }, 'image/jpeg');

    video.classList.add('hidden');
    canvas.classList.remove('hidden');

    this.els.captureBtn.classList.add('hidden');
    this.els.retakeBtn.classList.remove('hidden');
    this.els.confirmBtn.classList.remove('hidden');
  }

  retake() {
    this.resetCapture();
  }

  resetCapture() {
    this.capturedBlob = null;
    this.els.video.classList.remove('hidden');
    this.els.canvas.classList.add('hidden');

    this.els.captureBtn.classList.remove('hidden');
    this.els.retakeBtn.classList.add('hidden');
    this.els.confirmBtn.classList.add('hidden');
  }

  confirm() {
    if (!this.capturedBlob || !this.targetInputId) return;

    // Find the input in the main document
    // We look in the shadow root's host's root (document or another shadow root)
    const root = this.getRootNode(); 
    // If inside another shadow DOM, getRootNode returns that shadow root. 
    // If in main doc, it returns document.
    // However, getElementById is only on Document or ShadowRoot.
    
    let targetInput = null;
    if (root instanceof Document || root instanceof ShadowRoot) {
        targetInput = root.getElementById(this.targetInputId);
    } else {
        // Fallback to document if getRootNode fails or behaves unexpectedly
        targetInput = document.getElementById(this.targetInputId);
    }

    if (targetInput) {
      const file = new File([this.capturedBlob], 'webcam-photo.jpg', { type: 'image/jpeg' });
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      targetInput.files = dataTransfer.files;
      
      // Trigger change event so other scripts know the input changed
      targetInput.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      console.warn(`Target input #${this.targetInputId} not found.`);
    }

    this.close();
  }
}

customElements.define('webcam-capture', WebcamCapture);
