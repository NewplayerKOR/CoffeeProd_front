"use client"
import { confirmAction } from "@/components/confirm-action"

import { Check, FolderTree, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react"
import { type ChangeEvent, type FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { useUnsavedChanges } from "@/components/unsaved-changes-provider"
import {
  createAdminCategory,
  deleteAdminCategory,
  updateAdminCategory,
} from "@/lib/api/admin"
import { getCategories, getCategory, type Category } from "@/lib/api/catalog"
import { useFormErrorFocus } from "@/lib/form-feedback"
import { ApiError, validationErrorsToFieldMap } from "@/lib/api/types"

const inputClassName =
  "h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950 disabled:bg-neutral-100 disabled:text-neutral-400"

export function AdminCategoriesView() {
  const focusFormError = useFormErrorFocus()
  const [categories, setCategories] = useState<Category[]>([])
  const [formErrors, setFormErrors] = useState<{ create?: string; edit?: string }>({})
  const [formMessages, setFormMessages] = useState<{ create?: string; edit?: string }>({})
  const [draftName, setDraftName] = useState("")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState("")
  const [savedEditingName, setSavedEditingName] = useState("")
  const [message, setMessage] = useState<string | null>(null)
  const [messageTone, setMessageTone] = useState<"success" | "error">(
    "success"
  )
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [pendingCategoryId, setPendingCategoryId] = useState<number | null>(null)
  const editingRequest = useRef(0)
  const editNameRef = useRef<HTMLInputElement>(null)
  const editTriggerRef = useRef<HTMLButtonElement>(null)
  const focusNext = useRef<"name" | "trigger" | null>(null)
  const busy = isSubmitting || pendingCategoryId !== null
  useUnsavedChanges("category-create", "새 카테고리", draftName !== "", busy)
  const editGuard = useUnsavedChanges("category-edit", "카테고리 수정", editingId !== null && editingName !== savedEditingName, busy)

  useLayoutEffect(() => {
    if (busy || !focusNext.current) return
    const target = focusNext.current === "name" ? editNameRef.current : editTriggerRef.current
    target?.focus()
    focusNext.current = null
  }, [busy, editingId])

  useEffect(() => {
    let isActive = true

    async function loadCategories() {
      setIsLoading(true)
      setMessage(null)

      try {
        const nextCategories = await getCategories()

        if (isActive) {
          setCategories(nextCategories)
        }
      } catch (error) {
        if (isActive) {
          setMessageTone("error")
          setMessage(getAdminErrorMessage(error))
        }
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    void loadCategories()

    return () => {
      isActive = false
      editingRequest.current += 1
    }
  }, [])

  function handleDraftChange(event: ChangeEvent<HTMLInputElement>) {
    setFormErrors((current) => ({ ...current, create: undefined }))
    setFormMessages((current) => ({ ...current, create: undefined }))
    setDraftName(event.currentTarget.value)
    setMessage(null)
  }

  function handleEditingChange(event: ChangeEvent<HTMLInputElement>) {
    setFormErrors((current) => ({ ...current, edit: undefined }))
    setFormMessages((current) => ({ ...current, edit: undefined }))
    setEditingName(event.currentTarget.value)
    setMessage(null)
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget

    const name = draftName.trim()

    if (!name) {
      setFormErrors((current) => ({ ...current, create: "카테고리명을 입력해 주세요." }))
      focusFormError(form)
      return
    }

    setFormErrors((current) => ({ ...current, create: undefined }))
    setFormMessages((current) => ({ ...current, create: undefined }))
    setIsSubmitting(true)
    setMessage(null)

    try {
      const createdCategory = await createAdminCategory({ name })

      setCategories((current) => [...current, createdCategory])
      setDraftName("")
      setMessageTone("success")
      setMessage("카테고리를 생성했습니다.")
    } catch (error) {
      const fieldMessage = error instanceof ApiError ? validationErrorsToFieldMap(error.errors).name : undefined
      setFormErrors((current) => ({ ...current, create: fieldMessage }))
      setFormMessages((current) => ({ ...current, create: getAdminErrorMessage(error) }))
      focusFormError(form)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget

    if (editingId === null) {
      return
    }

    const name = editingName.trim()

    if (!name) {
      setFormErrors((current) => ({ ...current, edit: "수정할 카테고리명을 입력해 주세요." }))
      focusFormError(form)
      return
    }

    setFormErrors((current) => ({ ...current, edit: undefined }))
    setFormMessages((current) => ({ ...current, edit: undefined }))
    setIsSubmitting(true)
    setMessage(null)

    try {
      const updatedCategory = await updateAdminCategory(editingId, { name })

      setCategories((current) =>
        current.map((category) =>
          category.id === updatedCategory.id ? updatedCategory : category
        )
      )
      clearEditing(true)
      setMessageTone("success")
      setMessage("카테고리를 수정했습니다.")
    } catch (error) {
      const fieldMessage = error instanceof ApiError ? validationErrorsToFieldMap(error.errors).name : undefined
      setFormErrors((current) => ({ ...current, edit: fieldMessage }))
      setFormMessages((current) => ({ ...current, edit: getAdminErrorMessage(error) }))
      focusFormError(form)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function startEditing(category: Category, trigger: HTMLButtonElement) {
    if (editingId === category.id || !(await editGuard.confirmDiscard())) return
    const request = ++editingRequest.current
    setFormErrors((current) => ({ ...current, edit: undefined }))
    setFormMessages((current) => ({ ...current, edit: undefined }))
    setPendingCategoryId(category.id)
    setMessage(null)

    try {
      const latestCategory = await getCategory(category.id)
      if (request !== editingRequest.current) return

      editTriggerRef.current = trigger
      focusNext.current = "name"
      setEditingId(latestCategory.id)
      setEditingName(latestCategory.name)
      setSavedEditingName(latestCategory.name)
    } catch (error) {
      if (request === editingRequest.current) {
        setMessageTone("error")
        setMessage(getAdminErrorMessage(error))
      }
    } finally {
      if (request === editingRequest.current) setPendingCategoryId(null)
    }
  }

  async function handleDelete(category: Category) {
    if (busy) return
    if (!(await confirmAction({
      title: `${category.name} 카테고리 삭제`,
      description: `${category.name} 카테고리를 삭제하면 복구할 수 없습니다.${editingId === category.id ? " 현재 편집 중인 내용도 함께 버립니다." : ""}`,
      confirmLabel: "카테고리 삭제",
    }))) return
    setPendingCategoryId(category.id)
    setMessage(null)

    try {
      await deleteAdminCategory(category.id)
      setCategories((current) =>
        current.filter((item) => item.id !== category.id)
      )

      if (editingId === category.id) {
        clearEditing()
      }

      setMessageTone("success")
      setMessage("카테고리를 삭제했습니다.")
    } catch (error) {
      setMessageTone("error")
      setMessage(getAdminErrorMessage(error))
    } finally {
      setPendingCategoryId(null)
    }
  }

  function clearEditing(restoreFocus = false) {
    editingRequest.current += 1
    focusNext.current = restoreFocus ? "trigger" : null
    setFormErrors((current) => ({ ...current, edit: undefined }))
    setFormMessages((current) => ({ ...current, edit: undefined }))
    setEditingId(null)
    setEditingName("")
    setSavedEditingName("")
  }

  return (
    <section className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
      <div className="flex flex-col gap-5">
        <form
          className="rounded-lg border border-neutral-200 bg-white p-5 shadow-sm"
          noValidate
          aria-label="카테고리 생성"
          onSubmit={handleCreate}
        >
          <div className="flex items-center gap-2">
            <Plus className="size-5 text-neutral-500" />
            <h2 className="text-lg font-bold">카테고리 생성</h2>
          </div>
          <label
            className="mt-5 block text-sm font-semibold"
            htmlFor="category-name"
          >
            카테고리명
          </label>
          <input
            id="category-name"
            name="name"
            required
            aria-invalid={Boolean(formErrors.create)}
            aria-describedby={formErrors.create ? "category-name-error" : undefined}
            value={draftName}
            maxLength={50}
            disabled={busy}
            className={`${inputClassName} mt-2`}
            placeholder="예: 싱글 오리진"
            onChange={handleDraftChange}
          />
          {formErrors.create && (
            <p id="category-name-error" className="mt-2 text-xs font-medium text-red-600">
              {formErrors.create}
            </p>
          )}
          {formMessages.create && (
            <p data-form-error tabIndex={-1} role="alert" className="mt-3 text-sm font-medium text-red-600">
              {formMessages.create}
            </p>
          )}
          <Button type="submit" disabled={busy} className="mt-4 w-full">
            <Plus data-icon="inline-start" />
            {isSubmitting ? "처리 중" : "생성"}
          </Button>
        </form>
      </div>

      <div className="min-w-0 rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FolderTree className="size-5 text-neutral-500" />
            <h2 className="text-lg font-bold">카테고리 목록</h2>
          </div>
          <span className="text-sm text-neutral-500">
            {categories.length.toLocaleString()}개
          </span>
        </div>

        {message && (
          <p
            className={
              messageTone === "success"
                ? "mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm font-medium text-green-700"
                : "mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700"
            }
            role={messageTone === "error" ? "alert" : "status"}
          >
            {message}
          </p>
        )}

        {isLoading && (
          <p className="mt-5 text-sm text-neutral-600">
            카테고리 목록을 불러오고 있습니다.
          </p>
        )}

        {!isLoading && categories.length === 0 && (
          <p className="mt-5 text-sm text-neutral-600">
            등록된 카테고리가 없습니다.
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2">
          {categories.map((category) => (
            <div
              key={category.id}
              className="min-w-0 space-y-3 rounded-lg border border-neutral-200 bg-neutral-50 p-4"
            >
              <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
                <div className="min-w-0 grow md:basis-36">
                  <p id={`category-name-${category.id}`} className="font-semibold [overflow-wrap:anywhere]">{category.name}</p>
                  <p className="mt-1 text-sm text-neutral-500">
                    ID {category.id}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    aria-label={`${category.name} 카테고리 수정`}
                    aria-expanded={editingId === category.id}
                    aria-controls={editingId === category.id ? `category-editor-${category.id}` : undefined}
                    onClick={(event) => void startEditing(category, event.currentTarget)}
                  >
                    <Pencil data-icon="inline-start" />
                    수정
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={busy}
                    aria-label={`${category.name} 카테고리 삭제`}
                    onClick={() => void handleDelete(category)}
                  >
                    <Trash2 data-icon="inline-start" />
                    삭제
                  </Button>
                </div>
              </div>
              {editingId === category.id && (
                <form
                  id={`category-editor-${category.id}`}
                  className="min-w-0 border-t border-border pt-4"
                  noValidate
                  aria-label="카테고리 수정"
                  aria-describedby={`category-name-${category.id}`}
                  onSubmit={handleUpdate}
                >
                  <div className="flex items-center gap-2">
                    <Pencil className="size-5 text-neutral-500" />
                    <h3 className="text-base font-bold">카테고리 수정</h3>
                  </div>
                  <label
                    className="mt-5 block text-sm font-semibold"
                    htmlFor="editing-category-name"
                  >
                    카테고리명
                  </label>
                  <input
                    id="editing-category-name"
                    ref={editNameRef}
                    name="name"
                    required
                    aria-invalid={Boolean(formErrors.edit)}
                    aria-describedby={formErrors.edit ? "editing-category-name-error" : undefined}
                    value={editingName}
                    maxLength={50}
                    disabled={busy}
                    className={`${inputClassName} mt-2`}
                    onChange={handleEditingChange}
                  />
                  {formErrors.edit && (
                    <p id="editing-category-name-error" className="mt-2 text-xs font-medium text-red-600">
                      {formErrors.edit}
                    </p>
                  )}
                  {formMessages.edit && (
                    <p data-form-error tabIndex={-1} role="alert" className="mt-3 text-sm font-medium text-red-600">
                      {formMessages.edit}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button type="submit" disabled={busy}>
                      <Check data-icon="inline-start" />
                      저장
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={async () => { if (await editGuard.confirmDiscard()) clearEditing(true) }}
                    >
                      <RotateCcw data-icon="inline-start" />
                      취소
                    </Button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function getAdminErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    return error.message
  }

  return "관리자 요청을 처리하지 못했습니다."
}
