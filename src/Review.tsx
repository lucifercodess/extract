import { useMemo, useState } from 'react';
import {
  FileSearch,
  Link,
  Copy,
  Files,
  ChevronRight,
} from 'lucide-react';
import { Dialog, Tool } from './ui';
import { formatSize, fileSize, type Resource } from './domain';
import {
  searchFiles,
  inspectFiles,
  usageReport,
  relativePath,
  type Result,
} from './links';
type Props = {
  files: Resource[];
  jump: (r: Result) => void;
  path: string;
};
export function Review({ files, jump, path }: Props) {
  const [panel, setPanel] = useState<
    'Search' | 'Links' | 'References' | ''
  >('');
  const [query, setQuery] = useState('');
  const [match, setMatch] = useState(false);
  const [words, setWords] = useState(false);
  const [filter, setFilter] = useState('Problems');
  const [copy, setCopy] = useState('');
  const [source, setSource] = useState(path);
  const links = useMemo(
    () =>
      panel === 'Links' || panel === 'References'
        ? inspectFiles(files)
        : [],
    [panel, files],
  );
  const refs = useMemo(() => usageReport(files, links), [files, links]);
  const results = useMemo(
    () => searchFiles(files, query, match, words),
    [files, query, match, words],
  );
  const visible = links.filter(
    (i) =>
      filter === 'Everything' ||
      (filter === 'Problems' ? i.reason !== 'OK' : i.reason === filter),
  );
  function open(result: Result) {
    setPanel('');
    jump(result);
  }
  async function copyPath(target: string) {
    const relative = relativePath(source, target);
    try {
      await navigator.clipboard.writeText(relative);
      setCopy('Copied ' + relative);
    } catch {
      setCopy('Relative path: ' + relative);
    }
  }
  return (
    <>
      <div className="row">
        <Tool
          icon={FileSearch}
          label="Search files"
          onClick={() => setPanel('Search')}
        >
          Search
        </Tool>
        <Tool
          icon={Link}
          label="Check links"
          onClick={() => setPanel('Links')}
        >
          Links
        </Tool>
        <Tool
          icon={Files}
          label="References"
          onClick={() => {
            setSource(path);
            setPanel('References');
          }}
        />
      </div>
      {panel && (
        <Dialog title={'Project · ' + panel} close={() => setPanel('')}>
          {panel === 'Search' && (
            <>
              <input
                aria-label="Search project text"
                className="wide"
                placeholder="Search across text files…"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="row">
                <label>
                  <input
                    type="checkbox"
                    checked={match}
                    onChange={() => setMatch(!match)}
                  />{' '}
                  Match case
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={words}
                    onChange={() => setWords(!words)}
                  />{' '}
                  Whole words
                </label>
              </div>
              <p>
                {results.length}
                {results.length === 300 ? '+' : ''} matches
              </p>
              <div className="records">
                {results.map((hit) => (
                  <button
                    key={hit.source + hit.offset}
                    className="hit"
                    onClick={() => open(hit)}
                  >
                    <b>
                      {hit.source} · {hit.label}
                    </b>
                    <code>{hit.context}</code>
                  </button>
                ))}
              </div>
            </>
          )}
          {panel === 'Links' && (
            <>
              <p>
                Check relative file references in HTML, SVG and CSS.
                Fragment links, data URLs and dynamic references are
                excluded.
              </p>
              <div className="row">
                <select
                  aria-label="Filter links"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {[
                    'Problems',
                    'Everything',
                    'Missing',
                    'External',
                    'Root path',
                    'Invalid',
                    'Blocked',
                    'OK',
                  ].map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
                <small>
                  {visible.length} of {links.length} references
                </small>
              </div>
              <div className="records">
                {visible.slice(0, 300).map((item, i) => (
                  <button
                    className="hit"
                    key={i}
                    onClick={() => open(item)}
                  >
                    <b>
                      {item.source} · {item.label}
                    </b>
                    <span>
                      {item.reason} · {item.context}
                    </span>
                  </button>
                ))}
              </div>
              {!visible.length && <p>No matching links.</p>}
            </>
          )}
          {panel === 'References' && (
            <>
              <p>
                See which files directly reference each asset. Copy paths
                relative to your selected source file.
              </p>
              <label className="field">
                Source file
                <select
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setCopy('');
                  }}
                >
                  {files.map((f) => (
                    <option key={f.path}>{f.path}</option>
                  ))}
                </select>
              </label>
              <small>{copy}</small>
              <div className="records">
                {refs.map(({ file, refs }) => (
                  <div key={file.path} className="record">
                    <div className="expand">
                      <b>{file.path}</b> · {formatSize(fileSize(file))}
                      {!refs.length ? (
                        <p>No incoming references</p>
                      ) : (
                        refs.map((from) => (
                          <button
                            className="hit"
                            key={from}
                            onClick={() => {
                              const item = links.find(
                                (l) =>
                                  l.source === from &&
                                  l.target === file.path,
                              );
                              if (item) open(item);
                            }}
                          >
                            From {from}
                            <ChevronRight size={12} />
                          </button>
                        ))
                      )}
                    </div>
                    <Tool
                      icon={Copy}
                      label={'Copy path to ' + file.path}
                      onClick={() => copyPath(file.path)}
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
