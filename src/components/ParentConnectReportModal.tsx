import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, MessageCircle, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Modal } from './ui/Modal';
import { getTodayStr } from '../utils/dateUtils';
import { buildDailyStudyReport, formatDailyReportMessage, isParentConnectConfigured, normalizeIndianMobile } from '../utils/parentConnect';
import { getPomodoroCompletedCount } from '../utils/pomodoroStorage';

interface ParentConnectReportModalProps {
  open: boolean;
  onClose: () => void;
}

export const ParentConnectReportModal: React.FC<ParentConnectReportModalProps> = ({ open, onClose }) => {
  const { data, showToast } = useApp();
  const navigate = useNavigate();
  const [date, setDate] = useState(getTodayStr());
  const today = getTodayStr();

  useEffect(() => {
    if (open) setDate(getTodayStr());
  }, [open]);

  const report = useMemo(() => buildDailyStudyReport(data, date), [data, date]);
  const pomodoroCount = useMemo(() => getPomodoroCompletedCount(date), [date, open]);
  const configuredDetails = isParentConnectConfigured(data.settings.parentConnect)
    ? data.settings.parentConnect
    : null;
  const studentName = configuredDetails?.studentName || data.settings.studentName;
  const message = useMemo(
    () => formatDailyReportMessage(studentName, report, pomodoroCount),
    [studentName, report, pomodoroCount],
  );
  const parentMobile = configuredDetails
    ? normalizeIndianMobile(configuredDetails.parentWhatsAppMobile)
    : null;

  const openWhatsApp = () => {
    if (!parentMobile) {
      showToast('Add a valid parent WhatsApp number in Settings before sharing.', 'warning');
      return;
    }
    const url = `https://wa.me/${parentMobile.slice(1)}?text=${encodeURIComponent(message)}`;
    const whatsappWindow = window.open(url, '_blank');
    if (!whatsappWindow) {
      showToast('Your browser blocked the WhatsApp window. Allow pop-ups and try again.', 'warning');
      return;
    }
    whatsappWindow.opener = null;
    showToast('WhatsApp opened. Review the report and press Send there.');
  };

  return (
    <Modal open={open} onClose={onClose} title="Share Daily Report" subtitle="Review the locally generated report before opening WhatsApp." maxWidth="lg">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <label className="flex-1 text-xs font-medium text-slate-700">
            Report date
            <input
              type="date"
              value={date}
              max={today}
              onChange={(event) => {
                if (event.target.value) setDate(event.target.value);
              }}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <div className="text-xs text-slate-500 sm:pb-2">
            {parentMobile ? `WhatsApp: +${parentMobile.slice(1)}` : 'Parent Connect is not configured'}
          </div>
        </div>

        <label className="block text-xs font-medium text-slate-700">
          Report preview
          <textarea
            readOnly
            value={message}
            rows={15}
            aria-label="Daily study report preview"
            className="mt-1 w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm leading-6"
          />
        </label>

        {!parentMobile && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Add the required student and parent contact details to enable WhatsApp sharing.
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2">
          <button type="button" onClick={onClose} className="secondary-button">
            Close
          </button>
          <div className="flex flex-col sm:flex-row gap-2">
            {!parentMobile && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/settings');
                }}
                className="secondary-button"
              >
                <Settings className="h-4 w-4" />
                Configure Parent Connect
              </button>
            )}
            <button type="button" onClick={openWhatsApp} disabled={!parentMobile} className="primary-button disabled:cursor-not-allowed disabled:opacity-50">
              <MessageCircle className="h-4 w-4" />
              Open WhatsApp
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          The report stays in this browser until you choose to open WhatsApp. You must manually send it there.
        </p>
      </div>
    </Modal>
  );
};
