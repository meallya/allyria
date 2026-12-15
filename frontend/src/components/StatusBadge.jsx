const statusLabels = {
  want_to_read: 'Want to read',
  reading: 'Reading',
  completed: 'Completed',
}

export function StatusBadge({ status }) {
  const colors = {
    want_to_read: 'bg-[#eee9df] text-[#76614d]',
    reading: 'bg-[#e6eee8] text-[#4c6c56]',
    completed: 'bg-[#f4e7e5] text-[#9b5b59]',
  }

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-medium ${colors[status] || colors.want_to_read}`}>
      {statusLabels[status] || 'Want to read'}
    </span>
  )
}
