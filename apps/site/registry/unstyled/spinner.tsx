import { CheckIcon, LoaderCircleIcon } from 'lucide-react'
import styles from './index.module.css'

/** A spinner, or a check mark once what it stands for is done. */
export function Spinner({
  mode = 'loading',
}: {
  mode?: 'loading' | 'success'
}) {
  return mode === 'success' ? (
    <CheckIcon className={styles.Done} />
  ) : (
    <LoaderCircleIcon className={styles.Spinner} />
  )
}
