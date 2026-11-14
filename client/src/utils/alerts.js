const baseOptions = {
  background: '#151722',
  color: '#f5f5fa',
  confirmButtonColor: '#8d5cf6',
  cancelButtonColor: '#45495a',
  customClass: { container: 'zelit-swal-container', popup: 'zelit-swal-popup' },
};

const fire = async (options) => {
  const { default: Swal } = await import('sweetalert2');
  return Swal.fire({ ...baseOptions, ...options });
};

export const showSuccess = (title, text = '') => fire({ icon: 'success', title, text });
export const showError = (title, text = '') => fire({ icon: 'error', title, text });
export const showInfo = (title, text = '') => fire({ icon: 'info', title, text });

export const confirmAction = ({ title, text, confirmText = 'Confirm', danger = false }) => fire({
  icon: danger ? 'warning' : 'question',
  title,
  text,
  showCancelButton: true,
  confirmButtonText: confirmText,
  cancelButtonText: 'Cancel',
  confirmButtonColor: danger ? '#d33b53' : baseOptions.confirmButtonColor,
  reverseButtons: true,
});

export const promptForAccount = (featureName) => fire({
  icon: 'info',
  title: 'Free account required',
  text: `Create a free ZELIT account or log in to access ${featureName}. Public music discovery and playback remain available without an account.`,
  showCancelButton: true,
  confirmButtonText: 'Log in',
  cancelButtonText: 'Not now',
  reverseButtons: true,
});
