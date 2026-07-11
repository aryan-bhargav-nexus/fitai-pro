import { redirect } from 'next/navigation'

// QR check-in has been retired. Members now request check-ins from their
// dashboard and gym staff approve them. Send any old QR links there.
export default function CheckInPage() {
  redirect('/member-dashboard')
}
