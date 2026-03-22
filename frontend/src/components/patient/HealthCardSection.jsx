import { useState, useEffect, useRef } from 'react';
import {
  CreditCard,
  Download,
  Printer,
  Edit2,
  Save,
  X,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle,
  QrCode,
  Heart,
  Phone,
  Calendar,
  Droplet,
  Activity,
  RefreshCw,
} from 'lucide-react';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function HealthCardSection() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const cardRef = useRef(null);

  const [healthCard, setHealthCard] = useState({
    name: '',
    healthId: '',
    bloodGroup: '',
    dateOfBirth: '',
    emergencyContact: { name: '', phone: '', relation: '' },
    allergies: [],
    chronicConditions: [],
    lastUpdated: null,
  });

  const [form, setForm] = useState({ ...healthCard });
  const [newAllergy, setNewAllergy] = useState('');
  const [newCondition, setNewCondition] = useState('');

  useEffect(() => {
    fetchHealthCardData();
  }, []);

  useEffect(() => {
    if (healthCard.healthId) {
      generateQRCode();
    }
  }, [healthCard]);

  const fetchHealthCardData = async () => {
    try {
      const { data } = await api.get('/patient/health-card');
      const card = data.healthCard;
      setHealthCard({
        ...card,
        dateOfBirth: card.dateOfBirth ? card.dateOfBirth.split('T')[0] : '',
      });
      setForm({
        ...card,
        dateOfBirth: card.dateOfBirth ? card.dateOfBirth.split('T')[0] : '',
      });
    } catch (err) {
      toast.error('Failed to load health card data.');
    } finally {
      setLoading(false);
    }
  };

  const generateQRCode = async () => {
    const qrData = {
      name: healthCard.name,
      healthId: healthCard.healthId,
      bloodGroup: healthCard.bloodGroup || 'Not specified',
      dateOfBirth: healthCard.dateOfBirth || null,
      allergies: healthCard.allergies || [],
      chronicConditions: healthCard.chronicConditions || [],
      emergencyContact: healthCard.emergencyContact || null,
      lastUpdated: healthCard.lastUpdated,
      system: 'Patient AI - Vision-X 2026',
    };

    try {
      const url = await QRCode.toDataURL(JSON.stringify(qrData), {
        width: 200,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });
      setQrDataUrl(url);
    } catch (err) {
      console.error('QR generation error:', err);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data } = await api.put('/patient/health-card', {
        bloodGroup: form.bloodGroup,
        dateOfBirth: form.dateOfBirth || null,
        emergencyContact: form.emergencyContact,
        allergies: form.allergies,
        chronicConditions: form.chronicConditions,
      });

      setHealthCard({
        ...data.healthCard,
        name: healthCard.name,
        dateOfBirth: data.healthCard.dateOfBirth
          ? data.healthCard.dateOfBirth.split('T')[0]
          : '',
      });
      setEditing(false);
      toast.success('Health card updated successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update health card.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setForm({ ...healthCard });
    setEditing(false);
  };

  const addAllergy = () => {
    if (newAllergy.trim() && !form.allergies.includes(newAllergy.trim())) {
      setForm((f) => ({ ...f, allergies: [...f.allergies, newAllergy.trim()] }));
      setNewAllergy('');
    }
  };

  const removeAllergy = (index) => {
    setForm((f) => ({
      ...f,
      allergies: f.allergies.filter((_, i) => i !== index),
    }));
  };

  const addCondition = () => {
    if (newCondition.trim() && !form.chronicConditions.includes(newCondition.trim())) {
      setForm((f) => ({
        ...f,
        chronicConditions: [...f.chronicConditions, newCondition.trim()],
      }));
      setNewCondition('');
    }
  };

  const removeCondition = (index) => {
    setForm((f) => ({
      ...f,
      chronicConditions: f.chronicConditions.filter((_, i) => i !== index),
    }));
  };

  const handlePrint = () => {
    const printContent = cardRef.current;
    if (!printContent) return;

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Health Card - ${healthCard.name}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body {
              font-family: Arial, sans-serif;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              background: #f1f5f9;
              padding: 20px;
            }
            .card {
              width: 400px;
              background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
              border-radius: 16px;
              padding: 24px;
              color: white;
              box-shadow: 0 20px 40px rgba(0,0,0,0.3);
            }
            .header {
              text-align: center;
              border-bottom: 1px solid rgba(6, 182, 212, 0.3);
              padding-bottom: 16px;
              margin-bottom: 16px;
            }
            .header h1 {
              color: #06b6d4;
              font-size: 14px;
              font-weight: 600;
              letter-spacing: 2px;
            }
            .header h2 {
              font-size: 20px;
              margin-top: 8px;
            }
            .health-id {
              background: rgba(6, 182, 212, 0.1);
              border: 1px solid rgba(6, 182, 212, 0.3);
              border-radius: 8px;
              padding: 8px 16px;
              display: inline-block;
              margin-top: 8px;
            }
            .health-id span {
              color: #06b6d4;
              font-family: monospace;
              font-weight: bold;
              font-size: 16px;
            }
            .qr-section {
              text-align: center;
              padding: 20px 0;
            }
            .qr-section img {
              width: 160px;
              height: 160px;
              border-radius: 8px;
              background: white;
              padding: 8px;
            }
            .qr-section p {
              color: #94a3b8;
              font-size: 12px;
              margin-top: 8px;
            }
            .info-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 12px;
              margin-top: 16px;
            }
            .info-item {
              background: rgba(15, 23, 42, 0.5);
              border: 1px solid rgba(100, 116, 139, 0.2);
              border-radius: 8px;
              padding: 12px;
            }
            .info-item.full {
              grid-column: span 2;
            }
            .info-label {
              color: #94a3b8;
              font-size: 10px;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .info-value {
              color: white;
              font-size: 14px;
              margin-top: 4px;
              font-weight: 500;
            }
            .info-value.cyan {
              color: #06b6d4;
            }
            .info-value.red {
              color: #f87171;
            }
            .tags {
              display: flex;
              flex-wrap: wrap;
              gap: 6px;
              margin-top: 4px;
            }
            .tag {
              background: rgba(239, 68, 68, 0.1);
              border: 1px solid rgba(239, 68, 68, 0.3);
              color: #fca5a5;
              font-size: 11px;
              padding: 4px 8px;
              border-radius: 4px;
            }
            .tag.condition {
              background: rgba(251, 191, 36, 0.1);
              border-color: rgba(251, 191, 36, 0.3);
              color: #fcd34d;
            }
            .footer {
              text-align: center;
              margin-top: 16px;
              padding-top: 16px;
              border-top: 1px solid rgba(100, 116, 139, 0.2);
            }
            .footer p {
              color: #64748b;
              font-size: 10px;
            }
            @media print {
              body { background: white; }
            }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <h1>PATIENT AI HEALTH CARD</h1>
              <h2>${healthCard.name}</h2>
              <div class="health-id">
                <span>${healthCard.healthId}</span>
              </div>
            </div>
            <div class="qr-section">
              <img src="${qrDataUrl}" alt="QR Code" />
              <p>Scan for Medical History</p>
            </div>
            <div class="info-grid">
              <div class="info-item">
                <div class="info-label">Blood Group</div>
                <div class="info-value red">${healthCard.bloodGroup || 'Not set'}</div>
              </div>
              <div class="info-item">
                <div class="info-label">Date of Birth</div>
                <div class="info-value">${healthCard.dateOfBirth || 'Not set'}</div>
              </div>
              <div class="info-item full">
                <div class="info-label">Emergency Contact</div>
                <div class="info-value cyan">${
                  healthCard.emergencyContact?.name
                    ? `${healthCard.emergencyContact.name} (${healthCard.emergencyContact.relation || 'Contact'}) - ${healthCard.emergencyContact.phone}`
                    : 'Not set'
                }</div>
              </div>
              <div class="info-item full">
                <div class="info-label">Critical Allergies</div>
                <div class="tags">
                  ${
                    healthCard.allergies?.length
                      ? healthCard.allergies.map((a) => `<span class="tag">${a}</span>`).join('')
                      : '<span class="info-value">None recorded</span>'
                  }
                </div>
              </div>
              <div class="info-item full">
                <div class="info-label">Chronic Conditions</div>
                <div class="tags">
                  ${
                    healthCard.chronicConditions?.length
                      ? healthCard.chronicConditions
                          .map((c) => `<span class="tag condition">${c}</span>`)
                          .join('')
                      : '<span class="info-value">None recorded</span>'
                  }
                </div>
              </div>
            </div>
            <div class="footer">
              <p>Last Updated: ${healthCard.lastUpdated ? new Date(healthCard.lastUpdated).toLocaleDateString() : 'Never'}</p>
              <p style="margin-top: 4px;">Carry this card always. In emergency, show QR to any doctor.</p>
            </div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const handleDownload = async () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const width = 450;
    const height = 700;
    canvas.width = width;
    canvas.height = height;

    // Background gradient
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#0f172a');
    gradient.addColorStop(1, '#1e293b');
    ctx.fillStyle = gradient;
    ctx.roundRect(0, 0, width, height, 20);
    ctx.fill();

    // Header
    ctx.fillStyle = '#06b6d4';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('PATIENT AI HEALTH CARD', width / 2, 40);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Arial';
    ctx.fillText(healthCard.name, width / 2, 70);

    // Health ID box
    ctx.fillStyle = 'rgba(6, 182, 212, 0.1)';
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.4)';
    ctx.lineWidth = 1;
    ctx.roundRect(width / 2 - 90, 85, 180, 35, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#06b6d4';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(healthCard.healthId, width / 2, 108);

    // QR Code
    if (qrDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = '#ffffff';
        ctx.roundRect(width / 2 - 85, 140, 170, 170, 8);
        ctx.fill();
        ctx.drawImage(img, width / 2 - 75, 150, 150, 150);

        // "Scan for Medical History"
        ctx.fillStyle = '#94a3b8';
        ctx.font = '12px Arial';
        ctx.fillText('Scan for Medical History', width / 2, 330);

        // Draw rest of the card
        drawCardContent(ctx, width, height);
        downloadCanvas(canvas);
      };
      img.src = qrDataUrl;
    }
  };

  const drawCardContent = (ctx, width, height) => {
    const leftX = 30;
    const rightX = width / 2 + 15;
    let y = 365;

    // Info boxes
    const drawInfoBox = (x, y, w, h, label, value, valueColor = '#ffffff') => {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.2)';
      ctx.lineWidth = 1;
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px Arial';
      ctx.textAlign = 'left';
      ctx.fillText(label.toUpperCase(), x + 12, y + 18);

      ctx.fillStyle = valueColor;
      ctx.font = 'bold 14px Arial';
      ctx.fillText(value || 'Not set', x + 12, y + 38);
    };

    const boxW = (width - 70) / 2;
    drawInfoBox(leftX, y, boxW, 55, 'Blood Group', healthCard.bloodGroup, '#f87171');
    drawInfoBox(rightX, y, boxW, 55, 'Date of Birth', healthCard.dateOfBirth);

    y += 65;
    drawInfoBox(leftX, y, width - 60, 55, 'Emergency Contact',
      healthCard.emergencyContact?.name
        ? `${healthCard.emergencyContact.name} - ${healthCard.emergencyContact.phone}`
        : 'Not set',
      '#06b6d4'
    );

    y += 65;
    const allergiesText = healthCard.allergies?.length
      ? healthCard.allergies.join(', ')
      : 'None recorded';
    drawInfoBox(leftX, y, width - 60, 55, 'Critical Allergies', allergiesText, '#fca5a5');

    y += 65;
    const conditionsText = healthCard.chronicConditions?.length
      ? healthCard.chronicConditions.join(', ')
      : 'None recorded';
    drawInfoBox(leftX, y, width - 60, 55, 'Chronic Conditions', conditionsText, '#fcd34d');

    // Footer
    y += 75;
    ctx.fillStyle = '#64748b';
    ctx.font = '10px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(
      `Last Updated: ${healthCard.lastUpdated ? new Date(healthCard.lastUpdated).toLocaleDateString() : 'Never'}`,
      width / 2,
      y
    );
    ctx.fillText('Carry this card always. In emergency, show QR to any doctor.', width / 2, y + 15);
  };

  const downloadCanvas = (canvas) => {
    const link = document.createElement('a');
    link.download = `health-card-${healthCard.healthId}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    toast.success('Health card downloaded!');
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <RefreshCw className="h-8 w-8 animate-spin text-cyan-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Rural Healthcare Card</h2>
          <p className="mt-1 text-sm text-slate-400">
            Your offline-accessible health identity card with QR code
          </p>
        </div>
        <div className="flex gap-2">
          {!editing ? (
            <button
              onClick={() => setEditing(true)}
              className="flex items-center gap-2 rounded-lg border border-slate-600/50 bg-slate-800/60 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700/60"
            >
              <Edit2 className="h-4 w-4" />
              Edit Info
            </button>
          ) : (
            <>
              <button
                onClick={handleCancel}
                className="flex items-center gap-2 rounded-lg border border-slate-600/50 bg-slate-800/60 px-3 py-2 text-sm text-slate-400 hover:bg-slate-700/60"
              >
                <X className="h-4 w-4" />
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Health Card Preview */}
        <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-300">Card Preview</h3>
            <div className="flex gap-2">
              <button
                onClick={handleDownload}
                className="flex items-center gap-1.5 rounded-lg border border-cyan-700/40 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-300 hover:bg-cyan-500/20"
              >
                <Download className="h-3.5 w-3.5" />
                Download PNG
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 rounded-lg border border-slate-600/50 bg-slate-800/60 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-700/60"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
            </div>
          </div>

          {/* Card */}
          <div
            ref={cardRef}
            className="mx-auto max-w-sm overflow-hidden rounded-2xl border border-slate-700/50 bg-gradient-to-br from-[#0f172a] to-[#1e293b] p-5 shadow-xl"
          >
            {/* Header */}
            <div className="border-b border-cyan-500/20 pb-4 text-center">
              <p className="text-xs font-semibold tracking-widest text-cyan-400">
                PATIENT AI HEALTH CARD
              </p>
              <h3 className="mt-2 text-lg font-bold text-white">{healthCard.name}</h3>
              <div className="mt-2 inline-block rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5">
                <span className="font-mono text-sm font-bold text-cyan-300">
                  {healthCard.healthId}
                </span>
              </div>
            </div>

            {/* QR Code */}
            <div className="py-5 text-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Health Card QR"
                  className="mx-auto h-40 w-40 rounded-lg bg-white p-2"
                />
              ) : (
                <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-lg bg-slate-800">
                  <QrCode className="h-16 w-16 text-slate-600" />
                </div>
              )}
              <p className="mt-2 text-xs text-slate-400">Scan for Medical History</p>
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-700/40 bg-[#0f172a]/50 p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Blood Group</p>
                <p className="mt-1 font-semibold text-red-400">
                  {healthCard.bloodGroup || '—'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-700/40 bg-[#0f172a]/50 p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Date of Birth</p>
                <p className="mt-1 text-sm text-white">
                  {healthCard.dateOfBirth || '—'}
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-slate-700/40 bg-[#0f172a]/50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">
                Emergency Contact
              </p>
              <p className="mt-1 text-sm text-cyan-300">
                {healthCard.emergencyContact?.name
                  ? `${healthCard.emergencyContact.name} (${healthCard.emergencyContact.relation || 'Contact'})`
                  : '—'}
              </p>
              {healthCard.emergencyContact?.phone && (
                <p className="text-xs text-slate-400">{healthCard.emergencyContact.phone}</p>
              )}
            </div>

            <div className="mt-3 rounded-lg border border-slate-700/40 bg-[#0f172a]/50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">
                Critical Allergies
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {healthCard.allergies?.length ? (
                  healthCard.allergies.map((a, i) => (
                    <span
                      key={i}
                      className="rounded-md border border-red-700/40 bg-red-500/10 px-2 py-0.5 text-xs text-red-300"
                    >
                      {a}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">None recorded</span>
                )}
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-slate-700/40 bg-[#0f172a]/50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">
                Chronic Conditions
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {healthCard.chronicConditions?.length ? (
                  healthCard.chronicConditions.map((c, i) => (
                    <span
                      key={i}
                      className="rounded-md border border-amber-700/40 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-300"
                    >
                      {c}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">None recorded</span>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="mt-4 border-t border-slate-700/40 pt-3 text-center">
              <p className="text-[10px] text-slate-500">
                Last Updated:{' '}
                {healthCard.lastUpdated
                  ? new Date(healthCard.lastUpdated).toLocaleDateString()
                  : 'Never'}
              </p>
            </div>
          </div>

          {/* Instructions */}
          <div className="mt-4 rounded-lg border border-cyan-700/30 bg-cyan-500/5 p-3">
            <div className="flex gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0 text-cyan-400" />
              <p className="text-xs text-cyan-300">
                Carry this card always. In emergency, show QR to any doctor. They can scan it
                to get your basic medical info even without internet.
              </p>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <div className="space-y-4">
          {/* Blood Group */}
          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
            <div className="mb-3 flex items-center gap-2">
              <Droplet className="h-4 w-4 text-red-400" />
              <h3 className="text-sm font-semibold text-white">Blood Group</h3>
            </div>
            {editing ? (
              <div className="flex flex-wrap gap-2">
                {BLOOD_GROUPS.map((bg) => (
                  <button
                    key={bg}
                    onClick={() => setForm((f) => ({ ...f, bloodGroup: bg }))}
                    className={`rounded-lg border px-3 py-2 text-sm transition-all ${
                      form.bloodGroup === bg
                        ? 'border-red-500/50 bg-red-500/20 text-red-300'
                        : 'border-slate-600/50 bg-slate-800/60 text-slate-400 hover:border-slate-500'
                    }`}
                  >
                    {bg}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-lg font-semibold text-red-400">
                {healthCard.bloodGroup || 'Not set'}
              </p>
            )}
          </div>

          {/* Date of Birth */}
          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
            <div className="mb-3 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-white">Date of Birth</h3>
            </div>
            {editing ? (
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm((f) => ({ ...f, dateOfBirth: e.target.value }))}
                className="rounded-lg border border-slate-600 bg-[#0f172a] px-4 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            ) : (
              <p className="text-sm text-slate-300">{healthCard.dateOfBirth || 'Not set'}</p>
            )}
          </div>

          {/* Emergency Contact */}
          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
            <div className="mb-3 flex items-center gap-2">
              <Phone className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-white">Emergency Contact</h3>
            </div>
            {editing ? (
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Contact Name"
                  value={form.emergencyContact?.name || ''}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      emergencyContact: { ...f.emergencyContact, name: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-600 bg-[#0f172a] px-4 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="tel"
                    placeholder="Phone Number"
                    value={form.emergencyContact?.phone || ''}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        emergencyContact: {
                          ...f.emergencyContact,
                          phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                        },
                      }))
                    }
                    className="rounded-lg border border-slate-600 bg-[#0f172a] px-4 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Relation (e.g. Spouse)"
                    value={form.emergencyContact?.relation || ''}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        emergencyContact: { ...f.emergencyContact, relation: e.target.value },
                      }))
                    }
                    className="rounded-lg border border-slate-600 bg-[#0f172a] px-4 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div>
                {healthCard.emergencyContact?.name ? (
                  <>
                    <p className="text-sm text-cyan-300">
                      {healthCard.emergencyContact.name}
                      {healthCard.emergencyContact.relation &&
                        ` (${healthCard.emergencyContact.relation})`}
                    </p>
                    <p className="text-xs text-slate-400">{healthCard.emergencyContact.phone}</p>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">Not set</p>
                )}
              </div>
            )}
          </div>

          {/* Allergies */}
          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
            <div className="mb-3 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-400" />
              <h3 className="text-sm font-semibold text-white">Critical Allergies</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {(editing ? form.allergies : healthCard.allergies)?.map((a, i) => (
                <span
                  key={i}
                  className="flex items-center gap-1 rounded-lg border border-red-700/40 bg-red-500/10 px-2.5 py-1 text-sm text-red-300"
                >
                  {a}
                  {editing && (
                    <button onClick={() => removeAllergy(i)} className="hover:text-red-200">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              ))}
              {(editing ? form.allergies : healthCard.allergies)?.length === 0 && (
                <span className="text-sm text-slate-500">None recorded</span>
              )}
            </div>
            {editing && (
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  placeholder="Add allergy (e.g. Penicillin)"
                  value={newAllergy}
                  onChange={(e) => setNewAllergy(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addAllergy()}
                  className="flex-1 rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
                <button
                  onClick={addAllergy}
                  className="rounded-lg border border-red-700/40 bg-red-500/10 px-3 py-2 text-red-300 hover:bg-red-500/20"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Chronic Conditions */}
          <div className="rounded-xl border border-slate-700/40 bg-[#0a1326] p-5">
            <div className="mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-semibold text-white">Chronic Conditions</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {(editing ? form.chronicConditions : healthCard.chronicConditions)?.map((c, i) => (
                <span
                  key={i}
                  className="flex items-center gap-1 rounded-lg border border-amber-700/40 bg-amber-500/10 px-2.5 py-1 text-sm text-amber-300"
                >
                  {c}
                  {editing && (
                    <button onClick={() => removeCondition(i)} className="hover:text-amber-200">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              ))}
              {(editing ? form.chronicConditions : healthCard.chronicConditions)?.length === 0 && (
                <span className="text-sm text-slate-500">None recorded</span>
              )}
            </div>
            {editing && (
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  placeholder="Add condition (e.g. Diabetes)"
                  value={newCondition}
                  onChange={(e) => setNewCondition(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addCondition()}
                  className="flex-1 rounded-lg border border-slate-600 bg-[#0f172a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
                <button
                  onClick={addCondition}
                  className="rounded-lg border border-amber-700/40 bg-amber-500/10 px-3 py-2 text-amber-300 hover:bg-amber-500/20"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
