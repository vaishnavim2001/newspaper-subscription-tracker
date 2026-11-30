import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { Alert, Badge, EmptyState, SearchInput, Spinner } from "../components/UI.jsx";

export default function AdminResidents() {
  const [users, setUsers] = useState([]);
  const [apartments, setApartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("resident");
  const [sort, setSort] = useState("email");

  useEffect(() => {
    Promise.all([api.get("/users"), api.get("/apartments")])
      .then(([usersResponse, apartmentsResponse]) => { setUsers(usersResponse.data); setApartments(apartmentsResponse.data); })
      .catch((requestError) => setError(requestError.response?.data?.error || "Could not load residents."))
      .finally(() => setLoading(false));
  }, []);

  const apartmentMap = useMemo(() => new Map(apartments.map((apartment) => [apartment.id, apartment])), [apartments]);
  const filtered = useMemo(() => users
    .filter((user) => roleFilter === "all" || user.role === roleFilter)
    .filter((user) => user.email.toLowerCase().includes(search.toLowerCase()) || String(apartmentMap.get(user.apartment_id)?.unit_number || "").toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => sort === "email" ? a.email.localeCompare(b.email) : String(apartmentMap.get(a.apartment_id)?.unit_number || "").localeCompare(String(apartmentMap.get(b.apartment_id)?.unit_number || ""))),
  [users, roleFilter, search, sort, apartmentMap]);

  if (loading) return <Spinner label="Loading residents..." />;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">USER MANAGEMENT</p><h1>Residents</h1><p>View residents and their apartment assignments.</p></div></div>
      <Alert>{error}</Alert>
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search email or apartment..." />
        <select className="filter-select" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}><option value="resident">Residents</option><option value="admin">Administrators</option><option value="all">All users</option></select>
        <select className="filter-select" value={sort} onChange={(event) => setSort(event.target.value)}><option value="email">Sort by email</option><option value="apartment">Sort by apartment</option></select>
      </div>
      {filtered.length === 0 ? <EmptyState title="No residents found" text="Try changing your search or filters." /> : (
        <div className="card table-wrap">
          <table><thead><tr><th>Resident</th><th>Apartment</th><th>Floor</th><th>Role</th></tr></thead>
            <tbody>{filtered.map((user) => {
              const apartment = apartmentMap.get(user.apartment_id);
              return <tr key={user.id}><td><div className="table-person"><div className="avatar avatar-small">{user.email.charAt(0).toUpperCase()}</div><strong>{user.email}</strong></div></td><td>{apartment?.unit_number || "Not assigned"}</td><td>{apartment?.floor ?? "—"}</td><td><Badge tone={user.role === "admin" ? "blue" : "neutral"}>{user.role}</Badge></td></tr>;
            })}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
