import { TableStyles } from "react-data-table-component";

export const DEFAULT_ROWS_PER_PAGE = 10;
export const PAGINATION_ROWS_OPTIONS = [10, 15, 25, 50];

export const paginationComponentOptions = {
  rowsPerPageText: "Filas por página:",
  rangeSeparatorText: "de",
  noRowsPerPage: false,
  selectAllRowsItem: false,
};

export const dataTableCustomStyles: TableStyles = {
  table: {
    style: {
      backgroundColor: "#ffffff",
    },
  },
  headRow: {
    style: {
      backgroundColor: "#f8fafc",
      borderBottomWidth: "1px",
      borderBottomColor: "#e2e8f0",
      minHeight: "44px",
    },
  },
  headCells: {
    style: {
      fontSize: "13.5px",
      fontWeight: 600,
      color: "#334155",
      paddingLeft: "16px",
      paddingRight: "16px",
    },
  },
  rows: {
    style: {
      fontSize: "14px",
      color: "#1e293b",
      minHeight: "44px",
      borderBottomColor: "#f1f5f9",
    },
    highlightOnHoverStyle: {
      backgroundColor: "#f8fafc",
      borderBottomColor: "#e2e8f0",
      outline: "none",
    },
    stripedStyle: {
      backgroundColor: "#fcfdff",
    },
  },
  cells: {
    style: {
      paddingLeft: "16px",
      paddingRight: "16px",
      paddingTop: "8px",
      paddingBottom: "8px",
    },
  },
  pagination: {
    style: {
      fontSize: "13px",
      color: "#475569",
      minHeight: "48px",
      borderTopWidth: "1px",
      borderTopColor: "#e2e8f0",
      backgroundColor: "#ffffff",
    },
  },
};
