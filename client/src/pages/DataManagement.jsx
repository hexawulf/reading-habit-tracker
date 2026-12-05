// client/src/pages/DataManagement.js
import React from 'react';
import DataManagementComponent from '../components/DataManagement';
import './DataManagement.css';

const DataManagementPage = () => {
  return (
    <div className="data-management-page">
      <h1>Data Management</h1>
      
      <DataManagementComponent />
      
      <div className="data-privacy-info">
        <h2>Privacy Information</h2>
        <p>
          As a guest, your data stays in this browser: an uploaded CSV is read in memory on the
          server, the result is sent back to you, and nothing is stored. If you sign in, your book
          list, to-read pile and goals are saved to your account so they load on any device; Clear
          Data deletes them. Your reading data is never shared with anyone.
        </p>
        <p>
          To ensure you don't lose your data, we recommend regularly exporting a backup 
          using the export function above.
        </p>
      </div>
    </div>
  );
};

export default DataManagementPage;