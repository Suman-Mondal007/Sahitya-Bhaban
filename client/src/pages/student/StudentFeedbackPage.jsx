import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  MessageSquareHeart,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  GlassCard,
  SkeletonCard,
  SuccessTick,
  Textarea,
} from '../../components/ui';
import { studentApi } from '../../services/studentApi';
import { getErrorMessage } from '../../services/api';

const CATEGORIES = [
  'Teaching',
  'Study material',
  'Doubts',
  'App experience',
  'Suggestion',
  'Other',
];

const STATUS_BADGE = {
  new: { variant: 'pending', label: 'Sent' },
  read: { variant: 'primary', label: 'Read' },
  resolved: { variant: 'approved', label: 'Replied' },
};

export default function StudentFeedbackPage() {
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [category, setCategory] = useState('Teaching');
  const [message, setMessage] = useState('');
  const [allowPublic, setAllowPublic] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await studentApi.listFeedback();
      setItems(res.data?.data?.feedback || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load feedback history.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 10) {
      toast.error('Please write at least 10 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await studentApi.createFeedback({
        rating,
        category,
        message: trimmed,
        allowPublic,
      });
      setMessage('');
      setRating(5);
      setCategory('Teaching');
      setShowSuccess(true);
      toast.success('Feedback sent! Thank you.');
      loadHistory();
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not send feedback.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await studentApi.deleteFeedback(deleteTarget._id);
      toast.success('Feedback deleted.');
      setDeleteTarget(null);
      loadHistory();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete feedback.'));
    } finally {
      setDeleting(false);
    }
  };

  const displayStar = hoverRating || rating;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-slate-800 dark:text-slate-100 sm:text-3xl">
          Share Your Feedback
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Your thoughts help us make Sahitya Bhavan even better for every student.
        </p>
      </div>

      {/* Form */}
      <GlassCard strong rounded="3xl" padding="p-5 sm:p-6">
        {showSuccess ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <SuccessTick />
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              Thank you for your feedback!
            </h2>
            <p className="max-w-sm text-sm text-slate-600 dark:text-slate-400">
              Your teacher has received it and may reply shortly.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Star Rating */}
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
                How is your experience?
              </label>
              <div
                className="flex items-center gap-1.5"
                role="radiogroup"
                aria-label="Star rating"
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= displayStar;
                  return (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={rating === star}
                      aria-label={`${star} star${star > 1 ? 's' : ''}`}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(star)}
                      className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <Star
                        className={`h-7 w-7 transition-colors ${
                          active
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  );
                })}
                <span className="ml-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                  {rating}/5
                </span>
              </div>
            </div>

            {/* Category Chips */}
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
                Category
              </label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`min-h-[40px] rounded-full px-4 text-xs font-semibold transition ${
                        active
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'border border-blue-200/70 bg-white/70 text-slate-600 hover:bg-blue-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Message */}
            <div className="space-y-1">
              <Textarea
                label="Your Feedback"
                rows={4}
                maxLength={500}
                placeholder="Tell us what you liked or how we can improve (10–500 characters)..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              <p className="text-right text-xs text-slate-500 dark:text-slate-400">
                {message.length}/500
              </p>
            </div>

            {/* Public Consent */}
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-blue-200/60 bg-blue-50/50 p-3.5 text-xs text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-blue-600"
                checked={allowPublic}
                onChange={(e) => setAllowPublic(e.target.checked)}
              />
              <span>
                Allow Sahitya Bhavan to show my feedback (first name and class only) on the website.
              </span>
            </label>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="lg"
                icon={Send}
                loading={submitting}
                disabled={message.trim().length < 10}
              >
                Submit Feedback
              </Button>
            </div>
          </form>
        )}
      </GlassCard>

      {/* History */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquareHeart className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
            My Feedback History
          </h2>
        </div>

        {loading ? (
          <SkeletonCard />
        ) : items.length === 0 ? (
          <EmptyState
            icon={MessageSquareHeart}
            title="No feedback sent yet"
            description="Submit your first feedback above — your teacher reads every message!"
          />
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const badge = STATUS_BADGE[item.status] || STATUS_BADGE.new;
              return (
                <GlassCard key={item._id} strong padding="p-4 sm:p-5" className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-4 w-4 ${
                              s <= item.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        ))}
                      </span>
                      <Badge variant="primary">{item.category}</Badge>
                      <Badge variant={badge.variant} dot>{badge.label}</Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label="Delete feedback"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                    {item.message}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Sent {new Date(item.createdAt).toLocaleString('en-IN')}
                    {item.allowPublic ? ' · Shared with website consent' : ' · Private'}
                  </p>

                  {item.teacherReply && (
                    <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-3.5 text-sm dark:border-emerald-500/20 dark:bg-emerald-500/10">
                      <p className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                        Teacher&rsquo;s Reply
                      </p>
                      <p className="mt-1 text-emerald-900 dark:text-emerald-100 whitespace-pre-wrap">
                        {item.teacherReply}
                      </p>
                    </div>
                  )}
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        variant="danger"
        title="Delete this feedback?"
        description="This permanently removes your feedback message."
        confirmLabel="Delete"
      />
    </div>
  );
}
