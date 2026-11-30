import type { ChangeEventHandler, Ref } from "react"

import { cn } from "@/lib/utils"
import { PHOTO_FILE_ACCEPT } from "@/lib/photo-upload"

export function PhotoFileInput({ id, label, inputRef, invalid, describedBy, disabled, multiple, onChange }: {
  id: string
  label: string
  inputRef: Ref<HTMLInputElement>
  invalid: boolean
  describedBy: string
  disabled?: boolean
  multiple?: boolean
  onChange: ChangeEventHandler<HTMLInputElement>
}) {
  return (
    <div className="relative mt-3 w-fit max-w-full">
      <input ref={inputRef} id={id} type="file" className="peer sr-only"
        accept={PHOTO_FILE_ACCEPT} disabled={disabled} multiple={multiple}
        aria-invalid={invalid} aria-describedby={describedBy} onChange={onChange} />
      <label htmlFor={id} className={cn(
        "inline-flex min-h-11 items-center rounded-md border border-input bg-secondary px-3 text-sm font-medium text-secondary-foreground",
        "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
        disabled ? "opacity-60" : "cursor-pointer"
      )}>
        {label}
      </label>
    </div>
  )
}
