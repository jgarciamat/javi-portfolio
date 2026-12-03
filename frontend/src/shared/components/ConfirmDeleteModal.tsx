import { useI18n } from '@core/i18n/I18nContext';
import { Modal } from './Modal';
import './css/ConfirmDeleteModal.css';
import { Icon } from '@shared/components/Icon';

interface ConfirmDeleteModalProps {
  /** What is being deleted, when it is not a movement. */
  title?: string;
  message?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Confirmation shown before deleting something (a movement unless told otherwise). */
export function ConfirmDeleteModal({
  title,
  message,
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  const { t } = useI18n();
  const heading = title ?? t('app.confirm.delete.title');
  return (
    <Modal
      label={heading}
      onClose={onCancel}
      overlayClassName="confirm-delete-overlay"
      className="confirm-delete-modal"
    >
      <div className="confirm-delete-icon" aria-hidden="true">
        <Icon name="trash" />
      </div>
      <h2 className="confirm-delete-title">{heading}</h2>
      <p className="confirm-delete-message">{message ?? t('app.confirm.delete.message')}</p>
      <div className="confirm-delete-actions">
        <button type="button" className="btn-cancel" onClick={onCancel} autoFocus>
          {t('app.confirm.delete.cancel')}
        </button>
        <button type="button" className="btn-danger" onClick={onConfirm}>
          {t('app.confirm.delete.confirm')}
        </button>
      </div>
    </Modal>
  );
}
