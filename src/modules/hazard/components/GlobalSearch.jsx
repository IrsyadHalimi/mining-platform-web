import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, MapPin } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useDebounce } from '@shared/hooks/useDebounce';
import { formatTime, getStatusBadgeVariant } from '../utils/format';
import { Badge, Icon, Skeleton, Text } from '@shared/components/atoms';
import { SearchInput } from '@shared/components/molecules/SearchInput';

/**
 * GlobalSearch Molecule (HazardFlow)
 * Debounced 350ms search across Hazard Reports & Operational Areas.
 */
export function GlobalSearch({ onSelectResult, className }) {
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query.trim(), 350);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({ hazards: [], areas: [] });

  const containerRef = useRef(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    if (debounced.length < 2) {
      setResults({ hazards: [], areas: [] });
      setLoading(false);
      return;
    }

    const reqId = ++reqIdRef.current;
    setLoading(true);

    Promise.all([
      apiRequest('/hazards', { params: { search: debounced, page_size: 5 } }).catch(() => ({ items: [] })),
      apiRequest('/masters/areas', { params: { search: debounced, page_size: 4 } }).catch(() => ({ items: [] })),
    ]).then(([hz, ar]) => {
      if (reqId !== reqIdRef.current) return;
      setResults({
        hazards: hz.items || [],
        areas: ar.items || [],
      });
      setLoading(false);
    });
  }, [debounced]);

  const totalHits = results.hazards.length + results.areas.length;

  const handlePick = (targetTab, searchTerm) => {
    setOpen(false);
    setQuery('');
    onSelectResult?.(targetTab, searchTerm);
  };

  return (
    <div ref={containerRef} className={`relative w-full max-w-[380px] min-w-0 ${className || ''}`}>
      <SearchInput
        value={query}
        onChange={(val) => {
          setQuery(val);
          setOpen(val.trim().length > 0);
        }}
        onFocus={() => query.trim().length > 0 && setOpen(true)}
        placeholder="Search HZD number, title, location, area..."
        className="w-full h-[38px]"
      />

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 bg-surface shadow-lg max-h-[420px] overflow-y-auto">
          {query.trim().length < 2 ? (
            <div className="p-4 text-[12px] text-ink-muted">
              Type at least 2 characters to search hazard reports or operational areas.
            </div>
          ) : loading ? (
            <div className="p-4 flex flex-col gap-2.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : totalHits === 0 ? (
            <div className="p-4 text-[14px] text-ink-muted text-center">
              No results found for &quot;{debounced}&quot;.
            </div>
          ) : (
            <div className="flex flex-col py-1">
              {results.hazards.length > 0 && (
                <div>
                  <div className="px-3.5 py-1.5 bg-canvas text-[12px] font-bold uppercase text-ink-muted flex items-center gap-1.5">
                    <Icon as={AlertTriangle} size={13} className="text-danger" />
                    <span>Hazard Reports</span>
                  </div>
                  {results.hazards.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => handlePick('hazards', h.report_number)}
                      className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-sky-tint cursor-pointer"
                    >
                      <div className="min-w-0">
                        <Text as="div" size="md" weight="bold" tone="primary" className="truncate">
                          {h.report_number} — {h.title}
                        </Text>
                        <Text as="div" size="sm" tone="muted">
                          {h.report_date} {formatTime(h.report_time)} &bull; {h.area_name}
                        </Text>
                      </div>
                      <Badge variant={getStatusBadgeVariant(h.status)}>{h.status}</Badge>
                    </button>
                  ))}
                </div>
              )}

              {results.areas.length > 0 && (
                <div>
                  <div className="px-3.5 py-1.5 bg-canvas text-[12px] font-bold uppercase text-ink-muted flex items-center gap-1.5">
                    <Icon as={MapPin} size={13} className="text-brand" />
                    <span>Operational Areas</span>
                  </div>
                  {results.areas.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => handlePick('hazards', a.name)}
                      className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-sky-tint cursor-pointer"
                    >
                      <div className="min-w-0">
                        <Text as="div" size="md" weight="bold" tone="primary" className="truncate">
                          {a.code} — {a.name}
                        </Text>
                        <Text as="div" size="sm" tone="muted">
                          PIC: {a.pic_name || 'Unassigned'}
                        </Text>
                      </div>
                      <Badge variant="sky">{a.site_name}</Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
