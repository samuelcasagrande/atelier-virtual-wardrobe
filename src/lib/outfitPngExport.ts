import type { EditorialOutfitPiece } from '@/components/outfit/EditorialOutfitCard'
import { extractFirstName, formatBrl } from '@/lib/formatters'
import type { StudioTheme } from '@/types/database'

export type ExportCardFormat = 'editorial_4x5' | 'story_9x16' | 'spec_sheet'

export interface OutfitExportInput {
  ownerName: string
  theme: StudioTheme
  format: ExportCardFormat
  mannequinImageUrl?: string | null
  mannequinVersion?: number
  occasion?: string | null
  reasonLine?: string | null
  pieces: Array<
    EditorialOutfitPiece & {
      brand?: string | null
      cardPrice?: number | null
    }
  >
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function drawContainedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight)
  const boxAspect = boxW / Math.max(1, boxH)
  let drawW = boxW
  let drawH = boxH
  if (imgAspect > boxAspect) {
    drawH = boxW / imgAspect
  } else {
    drawW = boxH * imgAspect
  }
  const dx = boxX + (boxW - drawW) / 2
  const dy = boxY + (boxH - drawH) / 2
  ctx.drawImage(img, dx, dy, drawW, drawH)
}

function drawSwatchFallback(
  ctx: CanvasRenderingContext2D,
  hex: string | undefined,
  cx: number,
  cy: number,
  r: number,
  borderColor: string
) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = hex || '#5A5852'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = borderColor
  ctx.stroke()
  ctx.restore()
}

/**
 * Generates crisp, high-resolution client-side PNG blobs matching ATELIER's
 * signature 58% / 42% Editorial Outfit Card layout in 4:5, 9:16 Story, or Spec Sheet formats.
 */
export async function renderOutfitCardPng(input: OutfitExportInput): Promise<Blob> {
  const isDark = input.theme === 'obsidian'
  const palette = isDark
    ? {
        canvas: '#141413',
        surface: '#1B1A18',
        cyclorama: '#201F1D',
        well: '#262523',
        hairline: '#2C2B28',
        ink: '#F2F0EC',
        secondary: '#C9C4BA',
        caption: '#95918A',
        sage: '#7FB69E',
        onSage: '#141413',
      }
    : {
        canvas: '#FAF9F7',
        surface: '#FFFFFF',
        cyclorama: '#E2E1DF',
        well: '#ECEBE8',
        hairline: '#E6E3DD',
        ink: '#141413',
        secondary: '#5E5B55',
        caption: '#76726B',
        sage: '#3D6B59',
        onSage: '#FFFFFF',
      }

  const width = 1080
  const height =
    input.format === 'story_9x16'
      ? 1920
      : input.format === 'spec_sheet'
        ? 1560
        : 1350

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable.')

  // Wait briefly for web fonts if available
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready
  }

  // Preload mannequin + piece flat-lay images concurrently
  const [mannequinImg, ...pieceImgs] = await Promise.all([
    input.mannequinImageUrl ? loadCorsImage(input.mannequinImageUrl) : Promise.resolve(null),
    ...input.pieces.slice(0, 5).map((p) =>
      p.imageUrl ? loadCorsImage(p.imageUrl) : Promise.resolve(null)
    ),
  ])

  // Background fill
  ctx.fillStyle = palette.canvas
  ctx.fillRect(0, 0, width, height)

  // Card Frame geometry
  const padX = input.format === 'editorial_4x5' ? 0 : 48
  const cardTop = input.format === 'story_9x16' ? 190 : input.format === 'spec_sheet' ? 40 : 0
  const cardW = width - padX * 2
  const cardH =
    input.format === 'editorial_4x5'
      ? 1350
      : input.format === 'story_9x16'
        ? 1320
        : 1120

  // Story Masthead
  if (input.format === 'story_9x16') {
    ctx.fillStyle = palette.ink
    ctx.font = '400 54px "Instrument Serif", Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText('ATELIER', width / 2, 108)

    ctx.fillStyle = palette.caption
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif'
    ctx.fillText(
      (input.occasion || 'VIRTUAL STYLING STUDIO').toUpperCase(),
      width / 2,
      146
    )
  }

  // Draw Card Shell
  ctx.save()
  const radius = input.format === 'editorial_4x5' ? 0 : 20
  drawRoundedRect(ctx, padX, cardTop, cardW, cardH, radius)
  ctx.clip()

  const leftW = Math.round(cardW * 0.58)
  const rightW = cardW - leftW
  const rightX = padX + leftW

  // Left 58% Studio Cyclorama (#E2E1DF / #201F1D)
  ctx.fillStyle = palette.cyclorama
  ctx.fillRect(padX, cardTop, leftW, cardH)

  if (mannequinImg) {
    drawContainedImage(ctx, mannequinImg, padX + 18, cardTop + 72, leftW - 36, cardH - 124)
  } else {
    ctx.fillStyle = palette.caption
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('ATELIER MANNEQUIN STUDIO', padX + leftW / 2, cardTop + cardH / 2)
  }

  // Soft Sage Identity Locked Pill on top-left
  const badgeText = `IDENTITY LOCKED · V${input.mannequinVersion ?? 1}`
  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif'
  const badgeW = ctx.measureText(badgeText).width + 36
  drawRoundedRect(ctx, padX + 28, cardTop + 26, badgeW, 38, 19)
  ctx.fillStyle = palette.sage
  ctx.fill()
  ctx.fillStyle = palette.onSage
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(badgeText, padX + 46, cardTop + 45)

  // Bottom provenance micro-caption
  const ownedCount = input.pieces.filter((p) => p.slotSource !== 'url').length
  const urlCount = input.pieces.filter((p) => p.slotSource === 'url').length
  ctx.fillStyle = palette.caption
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText(
    `${ownedCount} Owned${urlCount > 0 ? ` · ${urlCount} Store URL` : ''}`,
    padX + 28,
    cardTop + cardH - 28
  )
  ctx.textAlign = 'right'
  ctx.fillText('ATELIER STUDIO', padX + leftW - 28, cardTop + cardH - 28)

  // 1px Vertical Hairline Divider
  ctx.fillStyle = palette.hairline
  ctx.fillRect(rightX, cardTop, 2, cardH)

  // Right 42% Breakdown Panel (#FFFFFF / #1B1A18)
  ctx.fillStyle = palette.surface
  ctx.fillRect(rightX + 2, cardTop, rightW - 2, cardH)

  // Bold Centered Uppercase First Name
  const uppercaseName = extractFirstName(input.ownerName)
  ctx.fillStyle = palette.ink
  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(uppercaseName.split('').join(' '), rightX + rightW / 2, cardTop + 62)

  ctx.fillStyle = palette.hairline
  ctx.fillRect(rightX + 32, cardTop + 102, rightW - 64, 1.5)

  // Vertical Hairline-Framed Flat-Lay Stack
  const stackPieces = input.pieces.slice(0, 5)
  const stackTop = cardTop + 126
  const stackBottom = cardTop + cardH - 32
  const availableH = stackBottom - stackTop
  const gap = 18
  const count = Math.max(1, stackPieces.length)
  const wellH = Math.min(245, Math.floor((availableH - gap * (count - 1)) / count))
  const totalStackH = wellH * count + gap * (count - 1)
  const startY = stackTop + Math.max(0, Math.floor((availableH - totalStackH) / 2))

  stackPieces.forEach((piece, idx) => {
    const wx = rightX + 30
    const ww = rightW - 60
    const wy = startY + idx * (wellH + gap)

    drawRoundedRect(ctx, wx, wy, ww, wellH, 14)
    ctx.fillStyle = palette.well
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = palette.hairline
    ctx.stroke()

    const img = pieceImgs[idx]
    const imgPad = 14
    const labelBandH = 38
    if (img) {
      drawContainedImage(ctx, img, wx + imgPad, wy + imgPad, ww - imgPad * 2, wellH - labelBandH - imgPad)
    } else {
      drawSwatchFallback(
        ctx,
        piece.dominantHex,
        wx + ww / 2,
        wy + (wellH - labelBandH) / 2,
        Math.min(34, (wellH - labelBandH) * 0.34),
        palette.hairline
      )
    }

    // Centered Uppercase Garment Micro-Label
    ctx.fillStyle = palette.secondary
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const labelText =
      piece.displayLabel.length > 24
        ? `${piece.displayLabel.slice(0, 23)}…`
        : piece.displayLabel
    ctx.fillText(labelText.toUpperCase(), wx + ww / 2, wy + wellH - 20)

    // Small price badge for Store URL slots
    if (piece.slotSource === 'url' && piece.pixPrice) {
      const priceLabel = formatBrl(piece.pixPrice)
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif'
      const pw = ctx.measureText(priceLabel).width + 18
      drawRoundedRect(ctx, wx + ww - pw - 10, wy + 10, pw, 26, 13)
      ctx.fillStyle = palette.surface
      ctx.fill()
      ctx.strokeStyle = palette.hairline
      ctx.stroke()
      ctx.fillStyle = palette.ink
      ctx.textAlign = 'center'
      ctx.fillText(priceLabel, wx + ww - pw / 2 - 10, wy + 23)
    }
  })

  ctx.restore()

  // Card outer border for Story / Spec Sheet
  if (input.format !== 'editorial_4x5') {
    drawRoundedRect(ctx, padX, cardTop, cardW, cardH, radius)
    ctx.lineWidth = 1.5
    ctx.strokeStyle = palette.hairline
    ctx.stroke()
  }

  // Story Footer Caption
  if (input.format === 'story_9x16') {
    const footY = cardTop + cardH + 64
    ctx.fillStyle = palette.ink
    ctx.font = '400 32px "Instrument Serif", Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText(
      input.reasonLine || 'Curated in ATELIER Virtual Styling Studio',
      width / 2,
      footY
    )

    const urlTotal = input.pieces
      .filter((p) => p.slotSource === 'url' && p.pixPrice)
      .reduce((sum, p) => sum + (p.pixPrice ?? 0), 0)
    if (urlTotal > 0) {
      ctx.fillStyle = palette.caption
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif'
      ctx.fillText(
        `Store Items Pix Total: ${formatBrl(urlTotal)}`,
        width / 2,
        footY + 46
      )
    }
  }

  // Spec Sheet Price & Provenance Table
  if (input.format === 'spec_sheet') {
    const tableTop = cardTop + cardH + 34
    ctx.fillStyle = palette.ink
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('OUTFIT SPECIFICATION & PRICING SHEET', padX, tableTop)

    ctx.fillStyle = palette.hairline
    ctx.fillRect(padX, tableTop + 18, cardW, 1.5)

    let rowY = tableTop + 50
    let totalPix = 0
    for (const piece of stackPieces) {
      const isStore = piece.slotSource === 'url'
      if (isStore && piece.pixPrice) totalPix += piece.pixPrice

      ctx.fillStyle = palette.ink
      ctx.font = '600 19px "Plus Jakarta Sans", sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText(piece.displayLabel.toUpperCase(), padX, rowY)

      ctx.fillStyle = palette.caption
      ctx.font = '500 17px "Plus Jakarta Sans", sans-serif'
      ctx.fillText(
        isStore
          ? `${piece.storeName || piece.brand || 'Store URL'} · Wishlist`
          : `${piece.brand || 'Owned Closet'} · In Wardrobe`,
        padX + 380,
        rowY
      )

      ctx.fillStyle = isStore ? palette.ink : palette.sage
      ctx.font = '600 19px "Plus Jakarta Sans", sans-serif'
      ctx.textAlign = 'right'
      ctx.fillText(
        isStore ? `${formatBrl(piece.pixPrice)} Pix` : 'Owned',
        padX + cardW,
        rowY
      )

      rowY += 46
    }

    ctx.fillStyle = palette.hairline
    ctx.fillRect(padX, rowY - 12, cardW, 1.5)

    ctx.fillStyle = palette.ink
    ctx.font = '700 21px "Plus Jakarta Sans", sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('TOTAL TO BUY (PIX)', padX, rowY + 24)
    ctx.textAlign = 'right'
    ctx.fillText(
      totalPix > 0 ? formatBrl(totalPix) : 'R$ 0,00 (100% Owned)',
      padX + cardW,
      rowY + 24
    )
  }

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Could not encode PNG image.'))
      },
      'image/png',
      1
    )
  })
}
