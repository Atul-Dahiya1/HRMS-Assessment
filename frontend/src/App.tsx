import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { apiDelete, apiGet, apiPost } from './api'

type Employee = {
  _id: string
  employeeId: string
  fullName: string
  email: string
  department: string
}

type AttendanceRecord = {
  _id: string
  employeeId: string
  date: string
  status: 'Present' | 'Absent'
}

type AttendanceResponse = {
  employee: Employee
  records: AttendanceRecord[]
}

type TabKey = 'employees' | 'attendance'

function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('employees')
  const [employees, setEmployees] = useState<Employee[]>([])
  const [employeesLoading, setEmployeesLoading] = useState(false)
  const [employeesError, setEmployeesError] = useState<string | null>(null)

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    null,
  )
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([])
  const [attendanceLoading, setAttendanceLoading] = useState(false)
  const [attendanceError, setAttendanceError] = useState<string | null>(null)

  const [creatingEmployee, setCreatingEmployee] = useState(false)
  const [createEmployeeError, setCreateEmployeeError] = useState<string | null>(
    null,
  )

  const [markingAttendance, setMarkingAttendance] = useState(false)
  const [markAttendanceError, setMarkAttendanceError] =
    useState<string | null>(null)

  const selectedEmployee = useMemo(
    () => employees.find((e) => e._id === selectedEmployeeId) ?? null,
    [employees, selectedEmployeeId],
  )

  useEffect(() => {
    void loadEmployees()
  }, [])

  async function loadEmployees() {
    try {
      setEmployeesLoading(true)
      setEmployeesError(null)
      const data = await apiGet<Employee[]>('/api/employees')
      setEmployees(data)
      if (!selectedEmployeeId && data.length > 0) {
        setSelectedEmployeeId(data[0]._id)
      }
    } catch (err: any) {
      setEmployeesError(err.message ?? 'Failed to load employees')
    } finally {
      setEmployeesLoading(false)
    }
  }

  async function handleCreateEmployee(form: FormData) {
    try {
      setCreatingEmployee(true)
      setCreateEmployeeError(null)
      const payload = {
        employeeId: form.get('employeeId')?.toString().trim() ?? '',
        fullName: form.get('fullName')?.toString().trim() ?? '',
        email: form.get('email')?.toString().trim() ?? '',
        department: form.get('department')?.toString().trim() ?? '',
      }
      const employee = await apiPost<Employee>('/api/employees', payload)
      setEmployees((prev) => [employee, ...prev])
      if (!selectedEmployeeId) {
        setSelectedEmployeeId(employee._id)
      }
    } catch (err: any) {
      setCreateEmployeeError(err.message ?? 'Failed to create employee')
    } finally {
      setCreatingEmployee(false)
    }
  }

  async function handleDeleteEmployee(id: string) {
    if (!window.confirm('Delete this employee and their attendance records?')) {
      return
    }
    try {
      await apiDelete(`/api/employees/${id}`)
      setEmployees((prev) => prev.filter((e) => e._id !== id))
      if (selectedEmployeeId === id) {
        setSelectedEmployeeId(
          (prevSelected) =>
            employees.find((e) => e._id !== id)?._id ?? prevSelected,
        )
        setAttendance([])
      }
    } catch (err: any) {
      alert(err.message ?? 'Failed to delete employee')
    }
  }

  async function loadAttendance(employeeDbId: string) {
    try {
      setAttendanceLoading(true)
      setAttendanceError(null)
      const data = await apiGet<AttendanceResponse>(
        `/api/employees/${employeeDbId}/attendance`,
      )
      setAttendance(data.records)
    } catch (err: any) {
      setAttendanceError(err.message ?? 'Failed to load attendance')
      setAttendance([])
    } finally {
      setAttendanceLoading(false)
    }
  }

  useEffect(() => {
    if (selectedEmployeeId) {
      void loadAttendance(selectedEmployeeId)
    } else {
      setAttendance([])
    }
  }, [selectedEmployeeId])

  async function handleMarkAttendance(form: FormData) {
    if (!selectedEmployeeId) return
    try {
      setMarkingAttendance(true)
      setMarkAttendanceError(null)
      const payload = {
        employeeId: selectedEmployeeId,
        date: form.get('date')?.toString() ?? '',
        status: (form.get('status')?.toString() ?? 'Present') as
          | 'Present'
          | 'Absent',
      }
      const record = await apiPost<AttendanceRecord>('/api/attendance', payload)
      setAttendance((prev) => [record, ...prev])
    } catch (err: any) {
      setMarkAttendanceError(err.message ?? 'Failed to mark attendance')
    } finally {
      setMarkingAttendance(false)
    }
  }

  return (
    <div className="app-root">
      <header className="app-header">
        <div>
          <h1>HRMS Lite</h1>
          <p className="subtitle">Minimal employee &amp; attendance manager</p>
        </div>
      </header>

      <main className="app-main">
        <nav className="tabs">
          <button
            type="button"
            className={`tab ${activeTab === 'employees' ? 'tab--active' : ''}`}
            onClick={() => setActiveTab('employees')}
          >
            Employees
          </button>
          <button
            type="button"
            className={`tab ${activeTab === 'attendance' ? 'tab--active' : ''}`}
            onClick={() => setActiveTab('attendance')}
            disabled={employees.length === 0}
          >
            Attendance
          </button>
        </nav>

        <section className="layout">
          <section className="panel">
            <h2>Add employee</h2>
            <EmployeeForm
              onSubmit={handleCreateEmployee}
              loading={creatingEmployee}
              error={createEmployeeError}
            />
          </section>

          <section className="panel">
            <h2>Employees</h2>
            {employeesLoading && <p className="muted">Loading employees…</p>}
            {employeesError && (
              <p className="error">
                {employeesError}{' '}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => loadEmployees()}
                >
                  Retry
                </button>
              </p>
            )}
            {!employeesLoading && employees.length === 0 && !employeesError && (
              <p className="muted">No employees yet. Add your first employee.</p>
            )}
            {employees.length > 0 && (
              <EmployeeTable
                employees={employees}
                selectedId={selectedEmployeeId}
                onSelect={setSelectedEmployeeId}
                onDelete={handleDeleteEmployee}
              />
            )}
          </section>
        </section>

        <section className="layout layout--stacked">
          <section className="panel">
            <h2>Mark attendance</h2>
            {employees.length === 0 && (
              <p className="muted">
                Add an employee before marking attendance.
              </p>
            )}
            {employees.length > 0 && (
              <>
                <div className="field">
                  <label htmlFor="employeeSelect">Employee</label>
                  <select
                    id="employeeSelect"
                    value={selectedEmployeeId ?? ''}
                    onChange={(e) =>
                      setSelectedEmployeeId(
                        e.target.value === '' ? null : e.target.value,
                      )
                    }
                  >
                    {employees.map((e) => (
                      <option key={e._id} value={e._id}>
                        {e.fullName} ({e.employeeId})
                      </option>
                    ))}
                  </select>
                </div>
                <EmployeeAttendanceForm
                  disabled={!selectedEmployee}
                  onSubmit={handleMarkAttendance}
                  loading={markingAttendance}
                  error={markAttendanceError}
                />
              </>
            )}
          </section>

          <section className="panel">
            <h2>
              Attendance history
              {selectedEmployee ? (
                <span className="tag">
                  {selectedEmployee.fullName} ({selectedEmployee.employeeId})
                </span>
              ) : null}
            </h2>
            {!selectedEmployee && employees.length > 0 && (
              <p className="muted">Select an employee to view records.</p>
            )}
            {attendanceLoading && (
              <p className="muted">Loading attendance records…</p>
            )}
            {attendanceError && (
              <p className="error">
                {attendanceError}{' '}
                <button
                  type="button"
                  className="link-button"
                  onClick={() =>
                    selectedEmployeeId && loadAttendance(selectedEmployeeId)
                  }
                >
                  Retry
                </button>
              </p>
            )}
            {!attendanceLoading &&
              selectedEmployee &&
              attendance.length === 0 &&
              !attendanceError && (
                <p className="muted">
                  No attendance records for this employee yet.
                </p>
              )}
            {attendance.length > 0 && (
              <AttendanceTable records={attendance} />
            )}
          </section>
        </section>
      </main>
    </div>
  )
}

type EmployeeFormProps = {
  onSubmit: (form: FormData) => void | Promise<void>
  loading: boolean
  error: string | null
}

function EmployeeForm({ onSubmit, loading, error }: EmployeeFormProps) {
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formEl = e.currentTarget
    const form = new FormData(formEl)
    await onSubmit(form)
    formEl.reset()
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="employeeId">Employee ID</label>
          <input id="employeeId" name="employeeId" required />
        </div>
        <div className="field">
          <label htmlFor="fullName">Full name</label>
          <input id="fullName" name="fullName" required />
        </div>
      </div>

      <div className="field-grid">
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required />
        </div>
        <div className="field">
          <label htmlFor="department">Department</label>
          <input id="department" name="department" required />
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <button type="submit" disabled={loading}>
        {loading ? 'Saving…' : 'Add employee'}
      </button>
    </form>
  )
}

type EmployeeTableProps = {
  employees: Employee[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onDelete: (id: string) => void
}

function EmployeeTable({
  employees,
  selectedId,
  onSelect,
  onDelete,
}: EmployeeTableProps) {
  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th />
            <th>Employee ID</th>
            <th>Name</th>
            <th>Email</th>
            <th>Department</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {employees.map((e) => (
            <tr
              key={e._id}
              className={e._id === selectedId ? 'row--selected' : undefined}
              onClick={() => onSelect(e._id)}
            >
              <td>
                <input
                  type="radio"
                  checked={e._id === selectedId}
                  onChange={() => onSelect(e._id)}
                />
              </td>
              <td>{e.employeeId}</td>
              <td>{e.fullName}</td>
              <td>{e.email}</td>
              <td>{e.department}</td>
              <td className="cell-actions">
                <button
                  type="button"
                  className="link-button link-button--danger"
                  onClick={(event) => {
                    event.stopPropagation()
                    onDelete(e._id)
                  }}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

type EmployeeAttendanceFormProps = {
  disabled: boolean
  onSubmit: (form: FormData) => void | Promise<void>
  loading: boolean
  error: string | null
}

function EmployeeAttendanceForm({
  disabled,
  onSubmit,
  loading,
  error,
}: EmployeeAttendanceFormProps) {
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    await onSubmit(form)
  }

  const today = new Date().toISOString().slice(0, 10)

  return (
    <form className="form" onSubmit={handleSubmit}>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="date">Date</label>
          <input
            id="date"
            name="date"
            type="date"
            defaultValue={today}
            required
            disabled={disabled}
          />
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue="Present" disabled={disabled}>
            <option value="Present">Present</option>
            <option value="Absent">Absent</option>
          </select>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <button type="submit" disabled={disabled || loading}>
        {loading ? 'Saving…' : 'Mark attendance'}
      </button>
    </form>
  )
}

type AttendanceTableProps = {
  records: AttendanceRecord[]
}

function AttendanceTable({ records }: AttendanceTableProps) {
  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record._id}>
              <td>{record.date}</td>
              <td>
                <span
                  className={
                    record.status === 'Present'
                      ? 'badge badge--success'
                      : 'badge badge--muted'
                  }
                >
                  {record.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default App
