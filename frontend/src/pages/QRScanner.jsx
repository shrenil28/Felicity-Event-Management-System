// QR Scanner Page — Organizer scans participant tickets for attendance
import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { eventAPI, attendanceAPI } from '../utils/api';
import '../styles/QRScanner.css';

const QRScanner = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scanResult, setScanResult] = useState(null); // { type: 'success'|'error'|'duplicate', message, data }
  const [scanHistory, setScanHistory] = useState([]);
  const [scannerActive, setScannerActive] = useState(false);
  const [mode, setMode] = useState('camera'); // 'camera' | 'file'

  const scannerRef = useRef(null);
  const html5QrCodeRef = useRef(null);

  // Fetch event info on mount
  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const res = await eventAPI.getEventById(eventId);
        setEvent(res.data.event || res.data);
      } catch (err) {
        console.error('Failed to fetch event:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();

    return () => {
      stopScanner();
    };
  }, [eventId]);

  // ---- Camera Scanner ----
  const startScanner = async () => {
    if (html5QrCodeRef.current) {
      await stopScanner();
    }

    try {
      const html5QrCode = new Html5Qrcode('qr-reader');
      html5QrCodeRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0
        },
        onScanSuccess,
        () => {} // ignore scan failures (no QR detected yet)
      );

      setScannerActive(true);
      setScanResult(null);
    } catch (err) {
      console.error('Camera start error:', err);
      setScanResult({
        type: 'error',
        message: 'Could not access camera. Please check permissions or try file upload.'
      });
    }
  };

  const stopScanner = async () => {
    try {
      if (html5QrCodeRef.current) {
        const state = html5QrCodeRef.current.getState();
        // State 2 = SCANNING
        if (state === 2) {
          await html5QrCodeRef.current.stop();
        }
        html5QrCodeRef.current.clear();
        html5QrCodeRef.current = null;
      }
    } catch (err) {
      console.error('Stop scanner error:', err);
    }
    setScannerActive(false);
  };

  // ---- File Upload Scanner ----
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setScanResult(null);

    try {
      const html5QrCode = new Html5Qrcode('qr-file-reader');
      const result = await html5QrCode.scanFile(file, true);
      html5QrCode.clear();
      await onScanSuccess(result);
    } catch (err) {
      console.error('File scan error:', err);
      setScanResult({
        type: 'error',
        message: 'Could not read QR code from the uploaded image. Please try a clearer image.'
      });
    }

    // Reset file input
    e.target.value = '';
  };

  // ---- Process Scanned Data ----
  const onScanSuccess = async (decodedText) => {
    // Pause scanner to prevent rapid duplicate calls
    if (html5QrCodeRef.current && scannerActive) {
      try {
        await html5QrCodeRef.current.pause(true);
      } catch {}
    }

    setScanResult({ type: 'processing', message: 'Processing scan...' });

    try {
      const res = await attendanceAPI.scanAttendance(decodedText, mode === 'file' ? 'file-upload' : 'qr-scan');
      const data = res.data;

      const result = {
        type: 'success',
        message: `${data.attendance.participant.name} checked in!`,
        data: data.attendance
      };
      setScanResult(result);
      setScanHistory(prev => [result, ...prev].slice(0, 50));
    } catch (err) {
      const status = err.response?.status;
      const errMsg = err.response?.data?.error || 'Unknown error';

      let result;
      if (status === 409) {
        const dupData = err.response?.data?.attendance;
        result = {
          type: 'duplicate',
          message: `Already scanned — ${dupData?.participantName || 'participant'} was checked in at ${dupData?.scannedAt ? new Date(dupData.scannedAt).toLocaleTimeString() : 'earlier'}`,
          data: dupData
        };
      } else {
        result = {
          type: 'error',
          message: `${errMsg}`
        };
      }
      setScanResult(result);
      setScanHistory(prev => [result, ...prev].slice(0, 50));
    }

    // Resume scanner after a brief pause
    setTimeout(async () => {
      if (html5QrCodeRef.current) {
        try {
          html5QrCodeRef.current.resume();
        } catch {}
      }
    }, 2000);
  };

  if (loading) return <div className="loading">Loading scanner...</div>;

  return (
    <div className="qr-scanner-page container">
      <div className="scanner-header">
        <div>
          <h1>QR Scanner</h1>
          {event && <p className="scanner-event-name">{event.name}</p>}
        </div>
        <div className="scanner-header-actions">
          <button
            className="btn-secondary"
            onClick={() => navigate(`/organizer/events/${eventId}/attendance`)}
          >
            Attendance Dashboard
          </button>
        </div>
      </div>

      {/* Mode Toggle */}
      <div className="scan-mode-toggle">
        <button
          className={`mode-btn ${mode === 'camera' ? 'active' : ''}`}
          onClick={() => { setMode('camera'); stopScanner(); }}
        >
          Camera
        </button>
        <button
          className={`mode-btn ${mode === 'file' ? 'active' : ''}`}
          onClick={() => { setMode('file'); stopScanner(); }}
        >
          File Upload
        </button>
      </div>

      {/* Scanner Area */}
      <div className="scanner-area card">
        {mode === 'camera' ? (
          <>
            <div id="qr-reader" className="qr-reader-container"></div>
            <div className="scanner-controls">
              {!scannerActive ? (
                <button className="btn-primary btn-lg" onClick={startScanner}>
                  Start Camera Scanner
                </button>
              ) : (
                <button className="btn-danger btn-lg" onClick={stopScanner}>
                  Stop Scanner
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div id="qr-file-reader" style={{ display: 'none' }}></div>
            <div className="file-upload-area">
              <div className="upload-icon">📤</div>
              <p>Upload a QR code image to scan</p>
              <label className="btn-primary btn-lg file-upload-label">
                Choose Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  hidden
                />
              </label>
            </div>
          </>
        )}
      </div>

      {/* Scan Result */}
      {scanResult && (
        <div className={`scan-result scan-result-${scanResult.type}`}>
          <p className="scan-result-message">{scanResult.message}</p>
          {scanResult.data && scanResult.type === 'success' && (
            <div className="scan-result-details">
              <span>{scanResult.data.ticketID}</span>
              <span>{scanResult.data.participant?.email}</span>
            </div>
          )}
        </div>
      )}

      {/* Scan History in this session */}
      {scanHistory.length > 0 && (
        <div className="scan-history card">
          <h3>Scan History (This Session)</h3>
          <div className="scan-history-list">
            {scanHistory.map((item, i) => (
              <div key={i} className={`history-item history-${item.type}`}>
                <span className="history-message">{item.message}</span>
                {item.data?.ticketID && <span className="history-ticket">{item.data.ticketID}</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default QRScanner;
