'use client'
import { useState } from 'react'
import { inputCls } from '@/components/ui'
import { KECAMATAN, WILAYAH_SEMARANG } from '@/lib/wilayah'

// Dua dropdown berantai: pilih kecamatan dulu, lalu kelurahan di kecamatan itu.
// Nilai dikirim sebagai field `kecamatan` dan `kelurahan`; server menyusunnya jadi satu alamat baku.
export function PilihWilayah({ wajib = false }: { wajib?: boolean }) {
  const [kecamatan, setKecamatan] = useState('')
  const kelurahan = kecamatan ? WILAYAH_SEMARANG[kecamatan] : []
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-semibold text-slate-700">
        Kecamatan
        <select
          name="kecamatan"
          required={wajib}
          value={kecamatan}
          onChange={(e) => setKecamatan(e.target.value)}
          className={inputCls}
        >
          <option value="">Pilih kecamatan</option>
          {KECAMATAN.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold text-slate-700">
        Kelurahan
        <select
          key={kecamatan}
          name="kelurahan"
          required={wajib || Boolean(kecamatan)}
          disabled={!kecamatan}
          defaultValue=""
          className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}
        >
          <option value="">{kecamatan ? 'Pilih kelurahan' : 'Pilih kecamatan dulu'}</option>
          {kelurahan.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
      </label>
    </div>
  )
}
