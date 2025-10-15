import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import $ from "jquery";
import "datatables.net-dt/css/jquery.dataTables.css";
import DT from "datatables.net-dt";
import type { IUserProfile } from "../../shared/interfaces/interfaces";
DataTable.use(DT);

interface DocumentRow {
  id: number;
  document_number: string;
  date: string;
  recipient: string;
  theme: string;
  executor: string;
  note: string;
  created_by?: { id: number };
}

interface DataTableResponse {
  draw: number;
  recordsTotal: number;
  recordsFiltered: number;
  data: DocumentRow[];
}

const Letters: React.FC = () => {
  const tableRef = useRef<HTMLTableElement>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [executors, setExecutors] = useState<IUserProfile[]>([]);
  const [selectedExecutor, setSelectedExecutor] = useState<string>("");
  const navigate = useNavigate();

  // Получаем список исполнителей
  useEffect(() => {
    fetch("http://127.0.0.1:8000/edo/api/users/?executor_only=true")
      .then(res => res.json())
      .then(data => setExecutors(data))
      .catch(() => setError("Ошибка при загрузке исполнителей"));
  }, []);

  // Инициализация DataTable
  useEffect(() => {
    if (!tableRef.current) return;

    // Если таблица уже существует — удаляем
    if ($.fn.DataTable.isDataTable(tableRef.current)) {
      $(tableRef.current).DataTable().destroy();
    }

    const table = $(tableRef.current).DataTable({
      serverSide: true,
      processing: true,
      ajax: {
        url: "http://127.0.0.1:8000/edo/api/documents/",
        type: "GET",
        data: function(d: any) {
          // Фильтр по исполнителю
          if (selectedExecutor) d.executor = selectedExecutor;
        },
        dataSrc: (json: DataTableResponse) => json.data || [],
        error: () => setError("Ошибка при загрузке данных таблицы")
      },
      columns: [
        {
          data: "document_number",
          title: "№",
          className: "text-center",
          render: (data, type) => {
            if (type !== "display") return data;
            return `<div class="d-flex justify-content-center align-items-center gap-1">
                      <span>${data}</span>
                      <button type="button" class="btn btn-sm btn-link p-0 ms-1 copy-doc-number" data-number="${data}" title="Копировать номер">
                        <i class="fas fa-copy text-secondary" style="font-size:0.75rem;"></i>
                      </button>
                    </div>`;
          }
        },
        {
          data: "date",
          title: "Дата",
          className: "text-center",
          render: (data) => new Date(data).toLocaleDateString("ru-RU")
        },
        { data: "recipient", title: "Получатель", className: "text-center" },
        { data: "theme", title: "Тема", className: "text-center" },
        { data: "executor", title: "Исполнитель", className: "text-center" },
        {
          data: "note",
          title: "Заметки",
          className: "text-center",
          render: (data) => (data ? data.toString().substring(0, 50) : "")
        },
        {
          data: null,
          title: "Действия",
          className: "text-center",
          orderable: false,
          render: () => "-"
        }
      ],
      language: {
        processing: "Обработка...",
        search: "Поиск:",
        lengthMenu: "Показывать _MENU_ записей",
        info: "Записи с _START_ до _END_ из _TOTAL_",
        infoEmpty: "Записи с 0 до 0 из 0",
        infoFiltered: "(отфильтровано из _MAX_ записей)",
        loadingRecords: "Загрузка...",
        zeroRecords: "Ничего не найдено",
        paginate: {
          first: "Первая",
          previous: "Предыдущая",
          next: "Следующая",
          last: "Последняя"
        }
      },
      pageLength: 20,
      lengthMenu: [20, 50, 100],
      initComplete: function() {
        setLoading(false);

        const $table = $(tableRef.current!);
        $table.on("click", "tbody tr", function(e) {
          if ($(e.target).closest(".copy-doc-number").length) return;
          const rowData = $table.DataTable().row(this).data() as DocumentRow | undefined;
          if (rowData) navigate(`/letters/${rowData.id}`);
        });

        // Копирование номера документа
        $table.on("click", ".copy-doc-number", function(e) {
          e.stopPropagation();
          const docNumber = $(this).data("number");
          navigator.clipboard.writeText(docNumber);
        });
      },
      destroy: true
    });

    return () => {
      if ($.fn.DataTable.isDataTable(tableRef.current!)) {
        $(tableRef.current!).DataTable().destroy();
      }
    };
  }, [selectedExecutor]);

  return (
    <div>
      <div className="card mb-3">
        <div className="card-body">
          <div className="d-flex align-items-center mb-3">
            <i className="bi bi-funnel me-2" style={{ fontSize: "1.5rem" }}></i>
            <div>
              <h6 className="mb-0">Фильтры</h6>
              <small className="text-muted">Уточните выборку по исполнителю</small>
            </div>
          </div>
          <div className="d-flex align-items-center gap-3">
            <div className="input-group" style={{ maxWidth: "400px" }}>
              <span className="input-group-text">
                <i className="bi bi-search"></i>
              </span>
              <select
                className="form-select"
                value={selectedExecutor}
                onChange={(e) => setSelectedExecutor(e.target.value)}
              >
                <option value="">Все исполнители</option>
                {executors.map((executor) => (
                  <option key={executor.id} value={executor.id?.toString()}>
                    {executor.username}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn btn-outline-secondary ms-auto"
              onClick={() => setSelectedExecutor("")}
            >
              Сброс
            </button>
          </div>
        </div>
      </div>

      {loading && <p>Загрузка данных...</p>}
      {error && <p style={{ color: "red" }}>Ошибка: {error}</p>}

      <table
        ref={tableRef}
        className="display table table-striped table-bordered"
        style={{ width: "100%" }}
      >
        <thead>
          <tr>
            <th>№</th>
            <th>Дата</th>
            <th>Получатель</th>
            <th>Тема</th>
            <th>Исполнитель</th>
            <th>Заметки</th>
            <th>Действия</th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    </div>
  );
};

export default Letters;
