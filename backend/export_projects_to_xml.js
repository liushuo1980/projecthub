const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

// Configure database path (now in the same directory as this script)
const dbPath = path.join(__dirname, 'database.sqlite');
const outputPath = path.join(__dirname, '../projects_analysis.xml');

if (!fs.existsSync(dbPath)) {
  console.error('Database not found at:', dbPath);
  process.exit(1);
}

const db = new Database(dbPath);

// Helper function to escape XML special characters
function escapeXml(unsafe) {
  if (typeof unsafe !== 'string') return unsafe || '';
  return unsafe.replace(/[<>&"']/g, function (m) {
    switch (m) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '"': return '&quot;';
      case "'": return '&apos;';
      default: return m;
    }
  });
}

function exportToXml() {
  try {
    console.log('Fetching projects from database...');
    
    // Select the requested fields, joining with users for owner's real name
    const projects = db.prepare(`
      SELECT 
        p.id, p.name, u.real_name as owner_name, p.description, 
        p.min_entry_fee, p.max_members, p.feasibility_analysis, p.risks,
        p.monetization, p.key_success_factors, p.status, p.created_at
      FROM projects p
      JOIN users u ON p.owner_id = u.id
    `).all();

    console.log(`Found ${projects.length} projects. Generating XML...`);

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<ProjectsAnalysis>\n';
    xml += `  <Meta>\n`;
    xml += `    <ExportDate>${new Date().toISOString()}</ExportDate>\n`;
    xml += `    <ProjectCount>${projects.length}</ProjectCount>\n`;
    xml += `    <Instructions>This file contains startup project proposals for AI analysis. Please evaluate similarity, potential for merging, and provide recommendations on execution priority.</Instructions>\n`;
    xml += `  </Meta>\n`;
    xml += '  <Projects>\n';

    for (const p of projects) {
      xml += `    <Project id="${p.id}">\n`;
      xml += `      <Name>${escapeXml(p.name)}</Name>\n`;
      xml += `      <Owner>${escapeXml(p.owner_name)}</Owner>\n`;
      xml += `      <Status>${escapeXml(p.status)}</Status>\n`;
      xml += `      <CreationDate>${p.created_at}</CreationDate>\n`;
      
      xml += `      <Financial>\n`;
      xml += `        <EntryFee currency="CNY">${p.min_entry_fee}</EntryFee>\n`;
      xml += `        <MonetizationModel>${escapeXml(p.monetization)}</MonetizationModel>\n`;
      xml += `      </Financial>\n`;
      
      xml += `      <Team>\n`;
      xml += `        <MaxMembers>${p.max_members}</MaxMembers>\n`;
      xml += `      </Team>\n`;

      xml += `      <Core>\n`;
      xml += `        <Description>${escapeXml(p.description)}</Description>\n`;
      xml += `        <Feasibility>${escapeXml(p.feasibility_analysis)}</Feasibility>\n`;
      xml += `        <Risks>${escapeXml(p.risks)}</Risks>\n`;
      xml += `        <KeySuccessFactors>${escapeXml(p.key_success_factors)}</KeySuccessFactors>\n`;
      xml += `      </Core>\n`;
      
      xml += `    </Project>\n`;
    }

    xml += '  </Projects>\n';
    xml += '</ProjectsAnalysis>';

    fs.writeFileSync(outputPath, xml, 'utf8');
    console.log(`Success! XML file generated at: ${path.resolve(outputPath)}`);

  } catch (err) {
    console.error('Error during export:', err);
  } finally {
    db.close();
  }
}

exportToXml();
