import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, QrCode, Save, Sparkles, Upload } from 'lucide-react';
import { Button, GlassCard, Input, SkeletonCard, Textarea } from '../../ui';
import ImagePicker from '../../common/ImagePicker';
import { teacherApi } from '../../../services/teacherApi';
import { getErrorMessage } from '../../../services/api';
import { getMediaUrl } from '../../../utils/cloudinaryUrl';
import { CLASSES } from '../../../config/classes';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/;

export default function PaymentSettingsTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [upiId, setUpiId] = useState('');
  const [payeeName, setPayeeName] = useState('Sahitya Bhavan');
  const [instructions, setInstructions] = useState('');
  const [qrImageUrl, setQrImageUrl] = useState('');
  const [qrFiles, setQrFiles] = useState([]);
  const [monthlyFeeByClass, setMonthlyFeeByClass] = useState({});
  const [upiError, setUpiError] = useState('');

  useEffect(() => {
    teacherApi
      .getPaymentSettings()
      .then((res) => {
        const d = res.data?.data || {};
        setUpiId(d.upiId || '');
        setPayeeName(d.payeeName || 'Sahitya Bhavan');
        setInstructions(d.instructions || '');
        setQrImageUrl(d.qrImage?.url || '');
        setMonthlyFeeByClass(d.monthlyFeeByClass || {});
      })
      .catch((err) => toast.error(getErrorMessage(err, 'Could not load payment settings.')))
      .finally(() => setLoading(false));
  }, []);

  const previewQrSrc = qrFiles[0]?.previewUrl || getMediaUrl(qrImageUrl);

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmedUpi = upiId.trim();
    if (trimmedUpi && !UPI_REGEX.test(trimmedUpi)) {
      setUpiError('Enter a valid UPI ID (e.g., name@bank).');
      return;
    }
    setUpiError('');
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('upiId', trimmedUpi);
      formData.append('payeeName', payeeName.trim() || 'Sahitya Bhavan');
      formData.append('instructions', instructions.trim());
      formData.append('monthlyFeeByClass', JSON.stringify(monthlyFeeByClass));
      if (qrFiles[0]?.file) {
        formData.append('qr', qrFiles[0].file);
      }

      const res = await teacherApi.updatePaymentSettings(formData);
      const updated = res.data?.data || {};
      setQrImageUrl(updated.qrImage?.url || qrImageUrl);
      setQrFiles([]);
      toast.success(res.data?.message || 'Payment settings saved!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save payment settings.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <SkeletonCard />;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <form onSubmit={handleSave} className="space-y-5 lg:col-span-7">
        <GlassCard strong rounded="3xl" padding="p-5 sm:p-6" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
                UPI &amp; QR Code Details
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Students see these details when clicking &ldquo;Pay Fees&rdquo;.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="UPI ID"
              placeholder="e.g., suvojit@upi"
              value={upiId}
              onChange={(e) => {
                setUpiId(e.target.value);
                if (upiError) setUpiError('');
              }}
              error={upiError}
            />
            <Input
              label="Payee Name"
              placeholder="Sahitya Bhavan"
              value={payeeName}
              onChange={(e) => setPayeeName(e.target.value)}
            />
          </div>

          <Textarea
            label="Payment Instructions (optional)"
            rows={3}
            placeholder="e.g., Please mention Student Name & Class in the UPI payment note."
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
          />

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Upload / Replace QR Code Image
            </label>
            <ImagePicker
              maxFiles={1}
              value={qrFiles}
              onChange={setQrFiles}
              helperText="PNG, JPG, or WEBP (max 5MB). Old QR is automatically replaced."
            />
            {qrImageUrl && qrFiles.length === 0 && (
              <p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <Upload className="h-3.5 w-3.5" /> Current QR image is active. Upload a new one to replace it.
              </p>
            )}
          </div>
        </GlassCard>

        <GlassCard strong rounded="3xl" padding="p-5 sm:p-6" className="space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
              Monthly Fee Structure (Class 1 – 12)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Used automatically when generating monthly fee rows for approved students. Updating a class amount also updates existing unpaid months for that class.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {CLASSES.map((cls) => {
              const rawVal = monthlyFeeByClass[String(cls)];
              const isUnset = rawVal === undefined || rawVal === null || rawVal === '';
              return (
                <div key={cls} className="space-y-1">
                  <Input
                    label={`Class ${cls}`}
                    type="number"
                    min="0"
                    step="50"
                    value={isUnset ? '' : rawVal}
                    onChange={(e) =>
                      setMonthlyFeeByClass((prev) => ({
                        ...prev,
                        [String(cls)]: e.target.value,
                      }))
                    }
                    placeholder="Not set"
                  />
                  {isUnset && (
                    <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                      Not set
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>

        <div className="flex justify-end">
          <Button type="submit" icon={Save} loading={saving} size="lg">
            Save Payment Settings
          </Button>
        </div>
      </form>

      {/* Live Student Preview */}
      <div className="lg:col-span-5">
        <GlassCard strong rounded="3xl" padding="p-5 sm:p-6" className="sticky top-24 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            <Sparkles className="h-3.5 w-3.5" />
            Live Student Preview
          </div>

          <div className="rounded-2xl border border-blue-200/70 bg-gradient-to-br from-blue-50/80 to-white/90 p-5 text-center shadow-sm dark:border-white/10 dark:from-slate-800/80 dark:to-slate-900/80">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {payeeName.trim() || 'Sahitya Bhavan'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Scan with any UPI app (GPay, PhonePe, Paytm)
            </p>

            <div className="mx-auto my-4 flex h-48 w-48 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-inner dark:border-white/15">
              {previewQrSrc ? (
                <img
                  src={previewQrSrc}
                  alt="UPI QR preview"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <QrCode className="h-12 w-12" />
                  <span className="text-xs font-medium">No QR uploaded</span>
                </div>
              )}
            </div>

            {upiId.trim() ? (
              <div className="mx-auto flex max-w-xs items-center justify-between gap-2 rounded-xl border border-blue-200 bg-white/90 px-3 py-2 text-xs dark:border-white/15 dark:bg-slate-800">
                <span className="truncate font-mono font-semibold text-slate-700 dark:text-slate-200">
                  {upiId.trim()}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(upiId.trim());
                    toast.success('UPI ID copied');
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 font-semibold text-blue-600 hover:bg-blue-100 dark:bg-blue-500/20 dark:text-blue-300"
                >
                  <Copy className="h-3 w-3" /> Copy
                </button>
              </div>
            ) : (
              <p className="text-xs italic text-slate-400">Add a UPI ID to show here</p>
            )}

            {instructions.trim() && (
              <p className="mt-3 rounded-xl bg-amber-50/90 p-2.5 text-left text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                {instructions.trim()}
              </p>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
