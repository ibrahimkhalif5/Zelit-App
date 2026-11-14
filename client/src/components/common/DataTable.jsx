export default function DataTable({
  columns,
  rows,
  rowKey = (row, index) => row.id || row._id || index,
  emptyMessage = 'No records to display.',
  caption,
  className = '',
}) {
  return (
    <div className="table-responsive sonix-table-wrap">
      <table className={`table sonix-table ${className}`.trim()}>
        {caption && <caption className="visually-hidden">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((column) => (
              <th scope="col" key={column.key || column.accessor}>{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((row, rowIndex) => (
            <tr key={rowKey(row, rowIndex)}>
              {columns.map((column) => (
                <td key={column.key || column.accessor}>
                  {column.render ? column.render(row, rowIndex) : row[column.accessor] ?? '—'}
                </td>
              ))}
            </tr>
          )) : (
            <tr>
              <td className="sonix-table-empty" colSpan={columns.length}>{emptyMessage}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
