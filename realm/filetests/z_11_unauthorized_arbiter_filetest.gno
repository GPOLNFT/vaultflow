// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_11_unauthorized_arbiter
package z_11_unauthorized_arbiter

import (
	"chain"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")
	stranger := testutils.TestAddress("stranger")
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 500}})
	id := vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Audit", "Desc", 7, "M1", "500")
	vaultflow.RaiseDispute(cross(cur), id, "Incomplete")

	testing.SetRealm(testing.NewUserRealm(stranger))
	testing.SetOriginCaller(stranger)
	vaultflow.ResolveDispute(cross(cur), id, 5000)
}

// Error:
// vaultflow: only the assigned arbiter can resolve disputes
