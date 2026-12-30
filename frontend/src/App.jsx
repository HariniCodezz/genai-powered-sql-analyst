
import { useState, useEffect } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import "./App.css";

function App() {
  const [question, setQuestion] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const [history, setHistory] = useState(() => {
    return JSON.parse(localStorage.getItem("queryHistory") || "[]");
  });

  const [showChart, setShowChart] = useState(false);
  const [groupColumn, setGroupColumn] = useState("");
  const [aggregation, setAggregation] = useState("count");
  const [metricColumn, setMetricColumn] = useState("");
  const [chartType, setChartType] = useState("bar");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(5);

  useEffect(() => {
    localStorage.setItem("queryHistory", JSON.stringify(history));
  }, [history]);

  const askQuestion = async (selectedQuestion = question) => {
    if (!selectedQuestion.trim()) return;

    setLoading(true);
    setData(null);
    setShowChart(false);
    setCurrentPage(1);
    setMetricColumn("");
    setQuestion(selectedQuestion);

    try {
      const response = await fetch("${import.meta.env.VITE_API_URL}/query", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: selectedQuestion,
        }),
      });

      const result = await response.json();
      setData(result);

      if (result.results) {
        setHistory((previous) => [
          selectedQuestion,
          ...previous.filter((item) => item !== selectedQuestion),
        ]);
      }
    } catch (error) {
      setData({
        error: "Unable to connect to the backend.",
      });
    } finally {
      setLoading(false);
    }
  };

  // Download results as CSV
  const downloadCSV = () => {
    if (!data?.results || data.results.length === 0) return;

    const headers = Object.keys(data.results[0]);

    const csvRows = [
      headers.join(","),
      ...data.results.map((row) =>
        headers.map((header) => {
          const value = row[header] ?? "";
          return `"${String(value).replace(/"/g, '""')}"`;
        }).join(",")
      ),
    ];

    const blob = new Blob([csvRows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "query_results.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  // Get result columns
  const columns = data?.results?.length
    ? Object.keys(data.results[0])
    : [];

  // Detect numeric columns
  const numericColumns = columns.filter((column) => {
    const values = data.results
      .map((row) => row[column])
      .filter(
        (value) =>
          value !== null &&
          value !== undefined &&
          value !== ""
      );

    return (
      values.length > 0 &&
      values.every(
        (value) =>
          typeof value !== "boolean" &&
          Number.isFinite(Number(value))
      )
    );
  });

  // Select default columns
  const defaultGroupColumn =
    columns.find((column) => !numericColumns.includes(column)) ||
    columns[0] ||
    "";

  const selectedGroupColumn = columns.includes(groupColumn)
    ? groupColumn
    : defaultGroupColumn;

  // Prefer meaningful numeric columns over ID columns
  const defaultMetricColumn =
    numericColumns.find(
      (column) =>
        /total|amount|quantity|price|revenue|sales|cost|profit|salary|score|value/i.test(column) &&
        !/(^id$|_id$)/i.test(column)
    ) ||
    numericColumns.find((column) => !/(^id$|_id$)/i.test(column)) ||
    numericColumns[0] ||
    "";

  const selectedMetricColumn = numericColumns.includes(metricColumn)
    ? metricColumn
    : defaultMetricColumn;

  // Aggregate rows for visualization
  const aggregatedData = [];

  if (selectedGroupColumn && data?.results) {
    const groups = {};

    data.results.forEach((row) => {
      const category = String(
        row[selectedGroupColumn] ?? "Unknown"
      );

      if (!groups[category]) {
        groups[category] = {
          total: 0,
          count: 0,
        };
      }

      if (aggregation === "count") {
        groups[category].count += 1;
      } else if (selectedMetricColumn) {
        const value = row[selectedMetricColumn];

        if (
          value !== null &&
          value !== undefined &&
          value !== "" &&
          Number.isFinite(Number(value))
        ) {
          groups[category].total += Number(value);
          groups[category].count += 1;
        }
      }
    });

    Object.entries(groups).forEach(([category, values]) => {
      let result = 0;

      if (aggregation === "count") {
        result = values.count;
      } else if (aggregation === "sum") {
        result = values.total;
      } else if (aggregation === "average") {
        result =
          values.count > 0
            ? values.total / values.count
            : 0;
      }

      aggregatedData.push({
        category,
        value: Number(result.toFixed(2)),
      });
    });
  }

  const canVisualize =
    columns.length >= 1 &&
    (aggregation === "count" || numericColumns.length > 0);

  // Pagination calculations
  const totalRows = data?.results?.length || 0;
  const totalPages = Math.ceil(totalRows / rowsPerPage);

  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;

  const currentRows = data?.results
    ? data.results.slice(startIndex, endIndex)
    : [];

  return (
    <div className="container">
      <h1>AI SQL Analyst</h1>

      <div className="search-box">
        <input
          type="text"
          placeholder="Ask a question about your data..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") askQuestion();
          }}
        />

        <button onClick={() => askQuestion()} disabled={loading}>
          {loading ? "Please wait..." : "Ask"}
        </button>
      </div>

      {/* Query History */}
      <div className="history-section">
        <h2>Query History</h2>

        {history.length > 0 ? (
          <>
            {history.map((item, index) => (
              <div key={index} className="history-item">
                <button
                  onClick={() => askQuestion(item)}
                  disabled={loading}
                >
                  {item}
                </button>
              </div>
            ))}

            <button
              onClick={() => setHistory([])}
              disabled={loading}
            >
              Clear History
            </button>
          </>
        ) : (
          <p>No previous queries.</p>
        )}
      </div>

      {loading && <p>Analyzing your question...</p>}

      {data && (
        <div>
          {data.error ? (
            <p>{data.error}</p>
          ) : (
            <>
              <h2>Generated SQL</h2>

              <div className="sql">
                {data.sql}
              </div>

              <h2>Results</h2>

              {totalRows > 0 ? (
                <>
                  <button onClick={downloadCSV}>
                    Download CSV
                  </button>

                  {/* Optional Smart Visualization */}
                  {canVisualize && (
                    <div className="visualization-section">
                      <button
                        onClick={() => setShowChart(!showChart)}
                      >
                        {showChart
                          ? "Hide Visualization"
                          : "Visualize Results"}
                      </button>

                      {showChart && (
                        <div className="chart-section">
                          <h2>Data Visualization</h2>

                          <div className="chart-controls">
                            <label>
                              Group by:
                              <select
                                value={selectedGroupColumn}
                                onChange={(e) =>
                                  setGroupColumn(e.target.value)
                                }
                              >
                                {columns.map((column) => (
                                  <option key={column} value={column}>
                                    {column}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label>
                              Aggregation:
                              <select
                                value={aggregation}
                                onChange={(e) =>
                                  setAggregation(e.target.value)
                                }
                              >
                                <option value="count">Count</option>
                                <option
                                  value="sum"
                                  disabled={numericColumns.length === 0}
                                >
                                  Sum
                                </option>
                                <option
                                  value="average"
                                  disabled={numericColumns.length === 0}
                                >
                                  Average
                                </option>
                              </select>
                            </label>

                            {aggregation !== "count" && (
                              <label>
                                Metric:
                                <select
                                  value={selectedMetricColumn}
                                  onChange={(e) =>
                                    setMetricColumn(e.target.value)
                                  }
                                >
                                  {numericColumns.map((column) => (
                                    <option key={column} value={column}>
                                      {column}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            )}

                            <label>
                              Chart type:
                              <select
                                value={chartType}
                                onChange={(e) =>
                                  setChartType(e.target.value)
                                }
                              >
                                <option value="bar">Bar Chart</option>
                                <option value="line">Line Chart</option>
                              </select>
                            </label>
                          </div>

                          {aggregatedData.length > 0 && (
                            <ResponsiveContainer width="100%" height={300}>
                              {chartType === "bar" ? (
                                <BarChart data={aggregatedData}>
                                  <CartesianGrid strokeDasharray="3 3" />
                                  <XAxis dataKey="category" />
                                  <YAxis />
                                  <Tooltip />
                                  <Bar dataKey="value" fill="#8884d8" />
                                </BarChart>
                              ) : (
                                <LineChart data={aggregatedData}>
                                  <CartesianGrid strokeDasharray="3 3" />
                                  <XAxis dataKey="category" />
                                  <YAxis />
                                  <Tooltip />
                                  <Line
                                    type="monotone"
                                    dataKey="value"
                                    stroke="#8884d8"
                                    strokeWidth={2}
                                  />
                                </LineChart>
                              )}
                            </ResponsiveContainer>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Results Table */}
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          {columns.map((column) => (
                            <th key={column}>{column}</th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {currentRows.map((row, index) => (
                          <tr key={index}>
                            {columns.map((column) => (
                              <td key={column}>
                                {row[column] ?? ""}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Controls */}
                  <div className="pagination">
                    <span>
                      Showing {startIndex + 1}–{Math.min(endIndex, totalRows)} of {totalRows} records
                    </span>

                    <div className="pagination-controls">
                      <label>
                        Rows per page:
                        <select
                          value={rowsPerPage}
                          onChange={(e) => {
                            setRowsPerPage(Number(e.target.value));
                            setCurrentPage(1);
                          }}
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={20}>20</option>
                        </select>
                      </label>

                      <button
                        onClick={() => setCurrentPage((page) => page - 1)}
                        disabled={currentPage === 1}
                      >
                        Previous
                      </button>

                      <span>
                        Page {currentPage} of {totalPages}
                      </span>

                      <button
                        onClick={() => setCurrentPage((page) => page + 1)}
                        disabled={currentPage === totalPages}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <p>No results found.</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
