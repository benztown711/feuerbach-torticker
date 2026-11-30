/** Symbol "ansehen" (Linien-Icon, design/README.md): "Spiele verfolgen" und die Knöpfe der Start-Tafel. */
export function EyeIcon({ class: cls = 'icon' }: { class?: string }) {
  return (
    <svg class={cls} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
