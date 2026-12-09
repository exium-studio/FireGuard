import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  FileSpreadsheet,
  MapPin,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useFireGuardStore } from '../../store/useFireGuardStore';
import type { Asset, AssetStatus, AssetType } from '../../services/types';
import {
  ASSET_TYPE_LABELS,
  formatShortDateId,
  parseAssetsCsv,
  STATUS_META,
} from '../../utils/fireguardRules';

const ASSET_TYPES: AssetType[] = [
  'APAR',
  'HYDRANT',
  'SMOKE_DETECTOR',
  'SPRINKLER',
  'FIRE_ALARM',
  'EMERGENCY_EXIT',
  'P3K',
  'ASSEMBLY_POINT',
];

export const AssetsView: React.FC = () => {
  const {
    buildings,
    assets,
    devices,
    inspections,
    addAsset,
    updateAsset,
    deleteAsset,
    importAssetsBatch,
    focusAssetIn3D,
    showToast,
  } = useFireGuardStore();

  const building = buildings[0];
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [floorFilter, setFloorFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [detailAssetId, setDetailAssetId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'info' | 'history' | 'iot' | 'docs'>('info');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [qrAssets, setQrAssets] = useState<Asset[] | null>(null);
  const [showCsvModal, setShowCsvModal] = useState(false);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (typeFilter !== 'ALL' && a.type !== typeFilter) return false;
      if (floorFilter !== 'ALL' && a.floorId !== floorFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (
        q &&
        !a.code.toLowerCase().includes(q) &&
        !a.name.toLowerCase().includes(q) &&
        !a.zoneName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [assets, search, typeFilter, floorFilter, statusFilter]);

  const detailAsset = useMemo(
    () => assets.find((a) => a.id === detailAssetId) || null,
    [assets, detailAssetId]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openBulkQr = () => {
    const list =
      selectedIds.length > 0
        ? assets.filter((a) => selectedIds.includes(a.id))
        : filteredAssets.slice(0, 8);
    if (list.length === 0) {
      showToast('Pilih minimal 1 aset untuk mencetak label QR.', 'danger');
      return;
    }
    setQrAssets(list);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Inventaris Aset Keselamatan ({assets.length})
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Kelola data APAR, Hydrant, Detektor Asap, Sprinkler, Alarm, dan cetak label QR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Impor CSV</span>
          </button>

          <button
            type="button"
            onClick={openBulkQr}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>
              Cetak QR {selectedIds.length > 0 ? `(${selectedIds.length})` : 'Massal'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingAsset(null);
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Aset</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
        <div className="relative flex-1 min-w-[210px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode aset, nama, atau zona..."
            aria-label="Cari aset"
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
        </div>

        <select
          aria-label="Filter jenis aset"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
        >
          <option value="ALL">Semua Jenis</option>
          {ASSET_TYPES.map((t) => (
            <option key={t} value={t}>
              {ASSET_TYPE_LABELS[t]}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter lantai aset"
          value={floorFilter}
          onChange={(e) => setFloorFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
        >
          <option value="ALL">Semua Lantai</option>
          {building.floors.map((f) => (
            <option key={f.id} value={f.id}>
              Lantai {f.level}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter status aset"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
        >
          <option value="ALL">Semua Status</option>
          <option value="normal">Normal</option>
          <option value="warning">Jatuh Tempo</option>
          <option value="critical">Kritis / Expired</option>
          <option value="offline">Offline</option>
        </select>
      </div>

      {/* High-Density Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 w-8">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua aset"
                    checked={
                      filteredAssets.length > 0 &&
                      selectedIds.length === filteredAssets.length
                    }
                    onChange={(e) =>
                      setSelectedIds(
                        e.target.checked ? filteredAssets.map((a) => a.id) : []
                      )
                    }
                  />
                </th>
                <th className="py-2.5 px-3 font-semibold">Kode &amp; Nama Aset</th>
                <th className="py-2.5 px-3 font-semibold">Jenis</th>
                <th className="py-2.5 px-3 font-semibold">Lokasi</th>
                <th className="py-2.5 px-3 font-semibold">Kedaluwarsa</th>
                <th className="py-2.5 px-3 font-semibold">Sensor IoT</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Tidak ada aset yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredAssets.map((a) => {
                  const floor = building.floors.find((f) => f.id === a.floorId);
                  const dev = a.iotDeviceId
                    ? devices.find((d) => d.id === a.iotDeviceId)
                    : null;
                  const meta = STATUS_META[a.status];
                  return (
                    <tr
                      key={a.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${a.code}`}
                          checked={selectedIds.includes(a.id)}
                          onChange={() => toggleSelect(a.id)}
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailAssetId(a.id);
                            setDetailTab('info');
                          }}
                          className="text-left group"
                        >
                          <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 group-hover:text-orange-600">
                            {a.code}
                          </div>
                          <div className="text-slate-600 dark:text-slate-400">
                            {a.name}
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                        {ASSET_TYPE_LABELS[a.type]}
                        <div className="text-[11px] text-slate-500">{a.capacity}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                        <div>Lantai {floor?.level ?? '-'}</div>
                        <div className="text-[11px] text-slate-500">{a.zoneName}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatShortDateId(a.expiryDate)}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {dev ? `${dev.currentValue} ${dev.unit}` : 'Manual'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`font-semibold ${meta.textClass}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => focusAssetIn3D(a.id, true)}
                            aria-label={`Lihat ${a.code} di Denah 3D`}
                            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                            title="Fokus di Denah 3D"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setQrAssets([a])}
                            aria-label={`Cetak QR ${a.code}`}
                            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                            title="Cetak QR"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAsset(a);
                              setShowCreateModal(true);
                            }}
                            className="px-2 py-1 rounded text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteAsset(a.id)}
                            aria-label={`Hapus ${a.code}`}
                            className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Asset Detail Modal / Drawer with 4 Tabs */}
      {detailAsset && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Aset ${detailAsset.code}`}
        >
          <div className="bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 w-full max-w-lg h-full flex flex-col shadow-2xl">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between">
              <div>
                <div className="font-mono text-xs font-semibold text-orange-600">
                  {detailAsset.code} · {ASSET_TYPE_LABELS[detailAsset.type]}
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {detailAsset.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailAssetId(null)}
                aria-label="Tutup detail aset"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex border-b border-slate-200 dark:border-slate-800 px-5 gap-5 text-xs font-medium">
              {(
                [
                  ['info', 'Info & Lokasi'],
                  ['history', 'Riwayat Servis'],
                  ['iot', 'Sensor IoT'],
                  ['docs', 'Dokumen'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setDetailTab(tabKey)}
                  className={`py-3 border-b-2 transition-colors whitespace-nowrap ${
                    detailTab === tabKey
                      ? 'border-orange-600 text-orange-600 dark:text-orange-400'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="p-5 flex-1 overflow-y-auto text-xs space-y-4">
              {detailTab === 'info' && (
                <div className="grid grid-cols-2 gap-3">
                  <InfoPair label="Status" value={STATUS_META[detailAsset.status].label} />
                  <InfoPair label="Merek" value={detailAsset.brand} />
                  <InfoPair label="Kapasitas" value={detailAsset.capacity} />
                  <InfoPair label="Media Pemadam" value={detailAsset.mediaType} />
                  <InfoPair label="Tanggal Beli" value={detailAsset.purchaseDate} mono />
                  <InfoPair label="Kedaluwarsa" value={detailAsset.expiryDate} mono />
                  <InfoPair label="Zona" value={detailAsset.zoneName} />
                  <InfoPair
                    label="Koordinat 3D"
                    value={`${detailAsset.position.x}, ${detailAsset.position.y}, ${detailAsset.position.z}`}
                    mono
                  />
                  {detailAsset.notes && (
                    <div className="col-span-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {detailAsset.notes}
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'history' && (
                <div className="space-y-2.5">
                  {inspections.filter((i) => i.assetId === detailAsset.id).length === 0 ? (
                    <p className="text-slate-500">Belum ada catatan inspeksi untuk aset ini.</p>
                  ) : (
                    inspections
                      .filter((i) => i.assetId === detailAsset.id)
                      .map((insp) => (
                        <div
                          key={insp.id}
                          className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1"
                        >
                          <div className="flex justify-between font-medium">
                            <span>{insp.inspectorName}</span>
                            <span className="font-mono text-slate-500">
                              {formatShortDateId(insp.inspectedAt)}
                            </span>
                          </div>
                          <div className="text-slate-600 dark:text-slate-300">{insp.notes}</div>
                        </div>
                      ))
                  )}
                </div>
              )}

              {detailTab === 'iot' && (() => {
                const dev = detailAsset.iotDeviceId
                  ? devices.find((d) => d.id === detailAsset.iotDeviceId)
                  : null;
                if (!dev) {
                  return (
                    <p className="text-slate-500">
                      Aset ini belum terhubung ke perangkat sensor IoT. Hubungkan melalui menu Perangkat IoT.
                    </p>
                  );
                }
                return (
                  <div className="space-y-3">
                    <InfoPair label="Device UID" value={dev.deviceUid} mono />
                    <InfoPair label="Model & Protokol" value={`${dev.model} (${dev.protocol})`} />
                    <InfoPair
                      label="Pembacaan Saat Ini"
                      value={`${dev.currentValue} ${dev.unit}`}
                      mono
                    />
                    <InfoPair
                      label="Baterai & Sinyal"
                      value={`${dev.batteryPct}% · ${dev.rssiDbm} dBm`}
                      mono
                    />
                    <InfoPair label="Topik MQTT" value={dev.mqttTopic} mono />
                  </div>
                );
              })()}

              {detailTab === 'docs' && (
                <div className="space-y-2">
                  {detailAsset.documents.length === 0 ? (
                    <p className="text-slate-500">Belum ada dokumen sertifikat terlampir.</p>
                  ) : (
                    detailAsset.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {doc.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {doc.type} · {doc.uploadedAt} · {doc.sizeKb} KB
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setQrAssets([detailAsset]);
                  setDetailAssetId(null);
                }}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Cetak QR
              </button>
              <button
                type="button"
                onClick={() => {
                  focusAssetIn3D(detailAsset.id, true);
                  setDetailAssetId(null);
                }}
                className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold"
              >
                Lihat di Denah 3D
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Asset Modal */}
      {showCreateModal && (
        <AssetFormModal
          buildingFloors={building.floors}
          initial={editingAsset}
          onClose={() => setShowCreateModal(false)}
          onSave={(payload) => {
            if (editingAsset) {
              updateAsset(editingAsset.id, payload);
              showToast(`Aset ${payload.code} diperbarui.`, 'success');
            } else {
              addAsset(payload);
            }
            setShowCreateModal(false);
          }}
        />
      )}

      {/* QR Code Print Modal */}
      {qrAssets && (
        <QrPrintModal assets={qrAssets} onClose={() => setQrAssets(null)} />
      )}

      {/* CSV Import Modal */}
      {showCsvModal && (
        <CsvImportModal
          buildingId={building.id}
          floors={building.floors}
          onClose={() => setShowCsvModal(false)}
          onImport={(batch) => {
            importAssetsBatch(batch);
            setShowCsvModal(false);
          }}
        />
      )}
    </div>
  );
};

const InfoPair: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
    <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
    <div
      className={`text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5 break-all ${
        mono ? 'font-mono tabular-nums' : ''
      }`}
    >
      {value}
    </div>
  </div>
);

const AssetFormModal: React.FC<{
  buildingFloors: { id: string; level: number; name: string; elevationY: number; zones: { id: string; name: string }[] }[];
  initial: Asset | null;
  onClose: () => void;
  onSave: (payload: Omit<Asset, 'id' | 'documents'>) => void;
}> = ({ buildingFloors, initial, onClose, onSave }) => {
  const [code, setCode] = useState(initial?.code || '');
  const [name, setName] = useState(initial?.name || '');
  const [type, setType] = useState<AssetType>(initial?.type || 'APAR');
  const [brand, setBrand] = useState(initial?.brand || 'Servvo');
  const [capacity, setCapacity] = useState(initial?.capacity || '6 kg');
  const [mediaType, setMediaType] = useState(initial?.mediaType || 'Dry Chemical Powder ABC');
  const [floorId, setFloorId] = useState(initial?.floorId || buildingFloors[0].id);
  const [expiryDate, setExpiryDate] = useState(initial?.expiryDate || '2028-06-30');
  const [status, setStatus] = useState<AssetStatus>(initial?.status || 'normal');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      setError('Kode unik dan nama aset wajib diisi.');
      return;
    }
    const fl = buildingFloors.find((f) => f.id === floorId) || buildingFloors[0];
    onSave({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      type,
      brand: brand.trim() || 'Standar SNI',
      capacity: capacity.trim() || '-',
      mediaType: mediaType.trim() || '-',
      purchaseDate: initial?.purchaseDate || new Date().toISOString().slice(0, 10),
      expiryDate,
      lastInspectionDate: initial?.lastInspectionDate || new Date().toISOString().slice(0, 10),
      nextInspectionDate: initial?.nextInspectionDate || '2027-01-15',
      buildingId: 'bld-a',
      floorId: fl.id,
      zoneId: fl.zones[0]?.id || 'z-utama',
      zoneName: fl.zones[0]?.name || 'Koridor Utama',
      position: initial?.position || { x: 0, y: fl.elevationY, z: 2 },
      status,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={initial ? 'Ubah Aset' : 'Tambah Aset Baru'}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {initial ? `Ubah Aset ${initial.code}` : 'Tambah Aset Keselamatan Baru'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Tutup form aset">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        {error && (
          <div className="text-xs text-red-600 bg-red-50 dark:bg-red-950/40 p-2.5 rounded-lg">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label htmlFor="ast-code" className="block font-medium mb-1">
              Kode Unik Aset *
            </label>
            <input
              id="ast-code"
              required
              placeholder="APAR-L1-09"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label htmlFor="ast-type" className="block font-medium mb-1">
              Jenis Aset
            </label>
            <select
              id="ast-type"
              value={type}
              onChange={(e) => setType(e.target.value as AssetType)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {ASSET_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ASSET_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ast-name" className="block font-medium mb-1">
              Nama &amp; Lokasi Deskriptif *
            </label>
            <input
              id="ast-name"
              required
              placeholder="APAR Koridor Lift Selatan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="ast-brand" className="block font-medium mb-1">
              Merek
            </label>
            <input
              id="ast-brand"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="ast-cap" className="block font-medium mb-1">
              Kapasitas / Spesifikasi
            </label>
            <input
              id="ast-cap"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="ast-media" className="block font-medium mb-1">
              Media Pemadam
            </label>
            <input
              id="ast-media"
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="ast-floor" className="block font-medium mb-1">
              Lantai
            </label>
            <select
              id="ast-floor"
              value={floorId}
              onChange={(e) => setFloorId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {buildingFloors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ast-exp" className="block font-medium mb-1">
              Tanggal Kedaluwarsa
            </label>
            <input
              id="ast-exp"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label htmlFor="ast-status" className="block font-medium mb-1">
              Status Kondisi
            </label>
            <select
              id="ast-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as AssetStatus)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="normal">Normal</option>
              <option value="warning">Jatuh Tempo</option>
              <option value="critical">Kritis / Expired</option>
              <option value="offline">Offline</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
          >
            Simpan Aset
          </button>
        </div>
      </form>
    </div>
  );
};

const QrPrintModal: React.FC<{ assets: Asset[]; onClose: () => void }> = ({
  assets,
  onClose,
}) => {
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    Promise.all(
      assets.map(async (a) => {
        const url = await QRCode.toDataURL(
          JSON.stringify({ app: 'FireGuard', code: a.code, id: a.id }),
          { width: 160, margin: 1 }
        );
        return [a.id, url] as const;
      })
    ).then((pairs) => {
      if (!active) return;
      const map: Record<string, string> = {};
      for (const [k, v] of pairs) map[k] = v;
      setQrMap(map);
    });
    return () => {
      active = false;
    };
  }, [assets]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cetak Label QR Aset"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-3xl max-h-[86vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between no-print">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Pratinjau Cetak Stiker QR Aset ({assets.length} label)
            </h2>
            <p className="text-xs text-slate-500">
              Pindai menggunakan Aplikasi Mobile FireGuard untuk memulai inspeksi lapangan.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup pratinjau QR">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-4">
          {assets.map((a) => (
            <div
              key={a.id}
              className="border border-slate-300 dark:border-slate-700 rounded-lg p-3 flex flex-col items-center text-center bg-white text-slate-900"
            >
              <div className="text-[10px] font-bold tracking-wide text-red-600">
                FIREGUARD K3 ASSET
              </div>
              {qrMap[a.id] ? (
                <img
                  src={qrMap[a.id]}
                  alt={`QR Code ${a.code}`}
                  className="w-28 h-28 my-2"
                />
              ) : (
                <div className="w-28 h-28 my-2 bg-slate-100 rounded animate-pulse" />
              )}
              <div className="font-mono text-xs font-bold">{a.code}</div>
              <div className="text-[11px] text-slate-600 line-clamp-1">{a.name}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {ASSET_TYPE_LABELS[a.type]} · Exp {a.expiryDate}
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Lembar Stiker QR</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const SAMPLE_CSV = `code,name,type,brand,capacity,mediaType,floorLevel,zoneName,expiryDate
APAR-L1-15,APAR Tambahan Koridor Barat,APAR,Servvo,6 kg,Dry Powder ABC,1,Lobi Utama,2028-09-01
P3K-L3-02,Kotak P3K Ruang Genset,P3K,OneMed,Paket 50,Medis Lengkap,3,Ruang Utilitas & Genset,2028-03-15`;

const CsvImportModal: React.FC<{
  buildingId: string;
  floors: { id: string; level: number; elevationY: number; zones: { id: string; name: string }[] }[];
  onClose: () => void;
  onImport: (assets: Omit<Asset, 'id' | 'documents'>[]) => void;
}> = ({ buildingId, floors, onClose, onImport }) => {
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const parsed = useMemo(() => parseAssetsCsv(csvText), [csvText]);

  const handleConfirm = () => {
    if (parsed.rows.length === 0) return;
    const batch: Omit<Asset, 'id' | 'documents'>[] = parsed.rows.map((r, i) => {
      const fl = floors.find((f) => f.level === r.floorLevel) || floors[0];
      return {
        code: r.code,
        name: r.name,
        type: r.type,
        brand: r.brand,
        capacity: r.capacity,
        mediaType: r.mediaType,
        purchaseDate: new Date().toISOString().slice(0, 10),
        expiryDate: r.expiryDate,
        lastInspectionDate: new Date().toISOString().slice(0, 10),
        nextInspectionDate: '2027-01-20',
        buildingId,
        floorId: fl.id,
        zoneId: fl.zones[0]?.id || 'z-utama',
        zoneName: r.zoneName,
        position: { x: -4 + i * 2.5, y: fl.elevationY, z: 3 },
        status: 'normal',
      };
    });
    onImport(batch);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Impor Aset Massal via CSV"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Impor Aset Massal (CSV)
          </h2>
          <button type="button" onClick={onClose} aria-label="Tutup impor CSV">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Tempel data CSV atau unggah file `.csv` dengan header standar di bawah ini.
        </p>
        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          aria-label="Konten CSV aset"
          className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
        />
        <div className="text-xs space-y-1">
          <div className="font-medium text-emerald-700 dark:text-emerald-400">
            Siap diimpor: {parsed.rows.length} baris valid
          </div>
          {parsed.errors.map((err, idx) => (
            <div key={idx} className="text-red-600">
              {err}
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={parsed.rows.length === 0}
            onClick={handleConfirm}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-40"
          >
            Impor {parsed.rows.length} Aset
          </button>
        </div>
      </div>
    </div>
  );
};
