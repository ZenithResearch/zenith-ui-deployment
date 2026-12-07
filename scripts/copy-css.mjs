import {copyFile} from 'node:fs/promises';
await copyFile('src/DeploymentMonitor/DeploymentMonitor.css','dist/DeploymentMonitor/DeploymentMonitor.css');

await copyFile('src/WorkspaceConsole/WorkspaceConsole.css','dist/WorkspaceConsole/WorkspaceConsole.css');
await copyFile('src/Procedures/ProcedureWorkspace.css','dist/Procedures/ProcedureWorkspace.css');

await copyFile('src/HubSetup/HubSetup.css','dist/HubSetup/HubSetup.css');

await copyFile('src/YourHub/YourHub.css','dist/YourHub/YourHub.css');
await copyFile('src/YourHub/ConfigurationOverview.css','dist/YourHub/ConfigurationOverview.css');

await copyFile('src/MatrixSetup/MatrixSetup.css','dist/MatrixSetup/MatrixSetup.css');

await copyFile('src/MainHub/MainHub.css','dist/MainHub/MainHub.css');

await copyFile('src/MatrixChat/MatrixChat.css','dist/MatrixChat/MatrixChat.css');

await copyFile('src/Requests/RequestsWorkbench.css','dist/Requests/RequestsWorkbench.css');

await copyFile('src/MainHub/HubSidebar.css','dist/MainHub/HubSidebar.css');
await copyFile('src/Requests/RequestCard.css','dist/Requests/RequestCard.css');

await copyFile('src/YourHub/SetupDependencies.css','dist/YourHub/SetupDependencies.css');

await copyFile('src/Help/HubUserManual.css','dist/Help/HubUserManual.css');
await copyFile('src/ProcessExample/ProcessExample.css','dist/ProcessExample/ProcessExample.css');

await copyFile('src/Cases/CasesWorkbench.css','dist/Cases/CasesWorkbench.css');

await copyFile('src/Cases/CaseGraphInspector.css','dist/Cases/CaseGraphInspector.css');

await copyFile('src/Cases/CasePlanContent.css','dist/Cases/CasePlanContent.css');

await copyFile('src/Cases/CaseInitialReleaseReview.css','dist/Cases/CaseInitialReleaseReview.css');

await copyFile('src/MainHub/HubDashboard.css','dist/MainHub/HubDashboard.css');
