import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SignatureCanvas } from './SignatureCanvas'
import { sealDocumentSignature, verifyDocumentSignature } from '../lib/signatureSecurity'

const image = 'data:image/png;base64,AAAA'
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    setTransform() {},
    scale() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    clearRect() {},
  } as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(image)
})

describe('SignatureCanvas integrity state', () => {
  it('creates a document-bound envelope when a drawing finishes', () => {
    const onEnvelopeChange = vi.fn()
    const { container } = render(
      <SignatureCanvas
        documentContent="رضایت بیمار"
        signerNationalId="0012345678"
        onChange={() => {}}
        onEnvelopeChange={onEnvelopeChange}
      />
    )
    fireEvent.mouseDown(container.querySelector('canvas')!, { clientX: 10, clientY: 10 })
    fireEvent.mouseUp(container.querySelector('canvas')!)
    expect(onEnvelopeChange).toHaveBeenCalledTimes(1)
    const envelope = onEnvelopeChange.mock.calls[0][0]
    expect(envelope.signatureDataUrl).toBe(image)
    expect(verifyDocumentSignature(envelope, 'رضایت بیمار').isValid).toBe(true)
    expect(verifyDocumentSignature(envelope, 'عدم رضایت بیمار').isValid).toBe(false)
  })

  it('shows an old image as lacking a recorded integrity check', () => {
    render(<SignatureCanvas value={image} documentContent="رضایت بیمار" onChange={() => {}} />)
    expect(screen.getByText(/اثر انگشت ثبت‌شده ندارد/)).toBeTruthy()
    expect(screen.queryByText(/غیرقابل تغییر/)).toBeNull()
  })

  it('does not label a changed document as matching its original signature', () => {
    const envelope = sealDocumentSignature(image, 'رضایت بیمار', '0012345678')
    render(<SignatureCanvas value={image} envelope={envelope} documentContent="عدم رضایت بیمار" onChange={() => {}} />)
    expect(screen.getByText(/مطابقت ندارد/)).toBeTruthy()
  })
})
