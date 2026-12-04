import { escape } from "./format.js";
// Display workspace preferences, stock rules and deployment information.
export function settingsView({ app_info }) {
  // Build the settings page from backend metadata rather than hard-coding environment details.
  let html = "";
  html += `
<div class="page-header">
    <div class="page-title-group">
        <h1 class="page-title">Settings</h1>
        <p class="page-subtitle">Workspace preferences and operating rules.</p>
    </div>
</div>

<div class="settings-grid">
    <section class="settings-group-card">
        <div class="card-header">
            <div class="card-title-group">
                <h2 class="card-title">Preferences</h2>
                <span class="card-subtitle">Current display and catalog defaults</span>
            </div>
            <span class="badge badge-primary">Read only</span>
        </div>
        <div class="card-body no-padding">
            <div class="settings-row"><span class="settings-label">Currency</span><span class="settings-value">${escape(app_info.currency)}</span></div>
            <div class="settings-row"><span class="settings-label">Date and time</span><span class="settings-value">Asia/Kolkata, DD Mon YYYY, 12-hour clock</span></div>
            <div class="settings-row"><span class="settings-label">Product categories</span><span class="settings-value">${escape(app_info.categories.join(", "))}</span></div>
        </div>
    </section>

    <section class="settings-group-card">
        <div class="card-header">
            <div class="card-title-group">
                <h2 class="card-title">Inventory Rules</h2>
                <span class="card-subtitle">Applied consistently across Stockly</span>
            </div>
        </div>
        <div class="card-body settings-rules">
            <p><strong>Healthy:</strong> quantity &gt; reorder level</p>
            <p><strong>Low stock:</strong> 0 &lt; quantity &le; reorder level</p>
            <p><strong>Out of stock:</strong> quantity = 0</p>
            <p><strong>Stock out:</strong> requests cannot exceed available quantity.</p>
        </div>
    </section>

    <section class="settings-group-card">
        <div class="card-header">
            <div class="card-title-group">
                <h2 class="card-title">Application Information</h2>
                <span class="card-subtitle">Workspace deployment details</span>
            </div>
        </div>
        <div class="card-body no-padding">
            <div class="settings-row"><span class="settings-label">Application</span><span class="settings-value">${escape(app_info.name)}</span></div>
            <div class="settings-row"><span class="settings-label">Version</span><span class="settings-value">v${escape(app_info.version)}</span></div>
            <div class="settings-row"><span class="settings-label">Storage</span><span class="settings-value">${escape(app_info.database_label)}</span></div>
            <div class="settings-row"><span class="settings-label">Description</span><span class="settings-value">${escape(app_info.description)}</span></div>
        </div>
    </section>
</div>`;
  return html;
}
