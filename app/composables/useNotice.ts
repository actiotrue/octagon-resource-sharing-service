export function useNotice() {
  const notice = useState<string | null>('app-notice', () => null)

  function show(message: string) {
    notice.value = message
  }

  function hide() {
    notice.value = null
  }

  return { notice, show, hide }
}
